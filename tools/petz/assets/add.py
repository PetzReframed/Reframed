"""Add files to the named asset tree (resources/petz/): a legacy download or another addition lands where extract would
put it (toys/<toy>/, clothes/<garment>/, textures/<file>.bmp ...), with its index rows in extract's order, so the
build makes it like every other file. server.petz.additional_assets uses this for reviewed legacy downloads.
"""

from __future__ import annotations

import json
from pathlib import Path

from tools.petz.assets import pictures, sounds_flac
from tools.petz.assets.extract import Placer, ExtractError, digest, put, read_module
from tools.petz.assets.index import write_index
from tools.petz.assets.kinds import kinds as registered_kinds
from tools.petz.assets.tree import GAME_ROOT, order_key, tree_path

INDEX_FILES = ("index.json", "index.md", "README.md")


def load_index(game: Path) -> dict:
    return json.loads((game / "index.json").read_text(encoding="utf-8"))


def stored_copies(index: dict) -> dict:
    """extract's map of first copies, (group, sha256) -> tree path, as the index records it."""
    stored = {}
    for row in index["files"]:
        stored.setdefault(("file", row["sha256"]), row["tree"])
    for row in index["assets"]:
        if "storedAt" not in row:
            stored.setdefault((row["kind"], row["sha256"]), row["path"])
    return stored


def mark_same(index: dict) -> None:
    """Set "sameAs" on every plain file and module file with the same bytes as an earlier one of its group (index
    order is extract's order), and drop it where that no longer holds. pe/ parts keep "storedAt": their copies are
    where they are stored."""
    first: dict = {}
    for row in index["files"]:
        here = first.setdefault(("file", row["sha256"]), row["tree"])
        if here != row["tree"]:
            row["sameAs"] = here
        else:
            row.pop("sameAs", None)
    for row in index["assets"]:
        if "storedAt" in row or row["kind"] == "pe":
            continue
        here = first.setdefault((row["kind"], row["sha256"]), row["path"])
        if here != row["path"]:
            row["sameAs"] = here
        else:
            row.pop("sameAs", None)


def text_entries(game: Path, index: dict, registered: list, skip: set = frozenset()) -> dict:
    """{module tree: [Entry]} of the TXT resources of every module of the tree but skip (the sound lists the sounds
    kind reads for its labels) and the program's palette bitmap (the previews' colours), with their bytes."""
    from tools.petz.assets.build import module_payloads
    found = {}
    for row in index["modules"]:
        if row["tree"] in skip:
            continue
        doc = json.loads((game / row["tree"] / "module.json").read_text(encoding="utf-8"))
        wanted = {"text"} | ({"bitmaps"} if doc["pe"] is None else set())
        entries, payloads = module_payloads(game, row["tree"], doc, registered, only=wanted)
        keep = []
        for entry in entries:
            if entry in payloads and (entry.type == "TXT" or (entry.type, entry.name) == ("BMP", "PALETTE")):
                entry.data = payloads[entry]
                keep.append(entry)
        found[row["tree"]] = keep
    return found


def add(rows: list, game: Path = GAME_ROOT, *, log=print) -> list:
    """Write rows [(install path, bytes, origin, manifest row or None)] into the tree and its index. Returns the tree
    files written (for a caller that has to take them back). Nothing is written when a row has no place in the tree,
    its install path or tree path is taken, or a module does not convert."""
    game = Path(game).resolve()
    index = load_index(game)
    registered = registered_kinds()
    taken_install = {row.get("install", "").casefold() for row in index["modules"] + index["files"]}
    taken_tree = {row["tree"].casefold() for row in index["modules"] + index["files"]}
    items = []
    for key, data, origin, manifest_row in rows:
        tree = tree_path(key)
        if key.casefold() in taken_install or tree.casefold() in taken_tree or (game / tree).exists():
            raise ExtractError(f"{key} is already in the tree ({tree})")
        taken_install.add(key.casefold())
        taken_tree.add(tree.casefold())
        items.append((tree, key, data, origin, manifest_row))
    items.sort(key=lambda item: order_key(item[0]))
    modules = {tree: read_module(tree, key, data) for tree, key, data, _, _ in items if data[:2] == b"MZ"}
    if modules:
        # The kinds' prepare hooks see what extract would give them: the sound lists of every module in tree order
        # (labels and folders of sounds) and the program's palette.
        existing = text_entries(game, index, registered)
        order = sorted([*existing, *modules], key=order_key)
        everything = [entry for tree in order
                      for entry in (modules[tree].entries if tree in modules else existing[tree])]
        for kind in registered:
            if hasattr(kind, "prepare"):
                kind.prepare(everything)
    before = {path: path.read_bytes() for path in (game / name for name in INDEX_FILES) if path.is_file()}
    placer = Placer(game, registered, stored=stored_copies(index))
    placer.palettes.update(index.get("pictures", {}).get("palettes", {}))
    try:
        for tree, key, data, origin, manifest_row in items:
            if tree in modules:
                placer.module(tree, key, data, origin, manifest_row, modules[tree], {})
            else:
                placer.plain(tree, key, data, origin, manifest_row)
        merge(index, placer.rows)
        mark_same(index)
        if placer.palettes:
            index["pictures"] = {"format": pictures.FORMAT, "palettes": dict(sorted(placer.palettes.items()))}
        if placer.sounds:
            index["sounds"] = {"format": sounds_flac.FORMAT}
        for name, payload in write_index(index, registered).items():
            put(game / name, payload, set())
        check_round_trip(game, sorted(modules))  # after the index: it holds the pictures' colour tables
    except BaseException:
        take_back(game, placer.written, before)
        raise
    log(f"Added {len(items)} files to {game}: " + ", ".join(tree for tree, *_ in items))
    return sorted(placer.written)


def merge(index: dict, rows: dict) -> None:
    """Insert new modules, plain files and module files at extract's places."""
    index["modules"] = sorted(index["modules"] + rows["modules"], key=lambda row: order_key(row["tree"]))
    index["files"] = sorted(index["files"] + rows["files"], key=lambda row: order_key(row["tree"]))
    by_module: dict = {}
    for row in index["assets"] + rows["assets"]:
        by_module.setdefault(row["module"], []).append(row)
    index["assets"] = [row for module in index["modules"] for row in by_module.pop(module["tree"], [])]
    if by_module:
        raise ExtractError(f"module files without a module: {sorted(by_module)}")


def take_back(game: Path, written: set, before: dict) -> None:
    """Remove files an interrupted add wrote and put the index files back."""
    for path in sorted(written, reverse=True):
        if path.is_file() and path not in before:
            path.unlink()
    for path in sorted({parent for path in written for parent in path.parents if game in parent.parents},
                       reverse=True):
        if path.is_dir() and not any(path.iterdir()):
            path.rmdir()
    for path, payload in before.items():
        put(path, payload, set())


def check_round_trip(game: Path, trees: list) -> None:
    """Every added module folder makes its file back exactly (what the build will do)."""
    from tools.petz.assets.build import module_bytes
    registered = registered_kinds()
    for tree in trees:
        doc = json.loads((game / tree / "module.json").read_text(encoding="utf-8"))
        data = module_bytes(game, tree, doc, registered)
        if digest(data) != doc["sha256"]:
            raise ExtractError(f"{tree} does not make its file back")
