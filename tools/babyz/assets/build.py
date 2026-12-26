"""Reassemble the stock modules and build a playable house without the installation."""

from hashlib import sha256
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from tools.babyz.assets.source import read_stock, stock
from tools.babyz.assets.tree import BUILD, FORMAT, TREE, descriptors
from tools.babyz.baby_book import BOOK_BITMAPS
from tools.babyz.program import (BITMAPS, CERTIFICATE, HOUSE_HANDS, PLEDGE, PLEDGE_FILE, SCRIPT_COMMANDS,
                                 block_string, hand_path, hand_resource)
from tools.petz.assets import pictures, sounds_flac, tables
from tools.petz.assets.build import module_bytes, program_parts, tree_signature, write
from tools.petz.assets.extract import read_module
from tools.petz.assets.kinds import kinds


def check_row(row: dict, expected: dict) -> None:
    if any(row.get(key) != value for key, value in expected.items()):
        raise ValueError(f"Wrong Babyz source record for {expected['install']}")


def program_files(tree: Path, doc: dict, registered: list, original: bytes | None) -> dict:
    """Read all the program resources, then keep only the tables, bitmaps and cursors used by the house."""
    if doc["pe"] is not None:
        raise ValueError("Unexpected Babyz program sections")
    resources, decoded = program_parts(tree, doc, registered)
    commands = decoded["script commands"]
    if original is not None:
        module = read_module("program", doc["install"], original)
        if resources != {entry.key: entry.data for entry in module.entries} or (
                commands != descriptors(original)[tables.SCRIPT_COMMANDS][1]):
            raise ValueError("Babyz program resources differ from the installation")
    files = {SCRIPT_COMMANDS: commands}
    def resource(kind, number):
        blob, = [data for (k, name, _), data in resources.items() if (k, name) == (kind, number)]
        return blob

    files[PLEDGE_FILE] = block_string(resource(6, PLEDGE // 16 + 1), PLEDGE).encode("utf-8")
    for number in (*BOOK_BITMAPS, CERTIFICATE):
        files[f"{BITMAPS}/{number}.dib"] = resource(2, number)
    for number in HOUSE_HANDS:
        files[hand_path(number)] = resource(1, hand_resource(resource(12, number)))
    return files


def reconstruct(tree: Path, output: Path | None = None, game_dir: Path | None = None) -> int:
    """Check every source, optionally writing the verified files or comparing an installation."""
    index = json.loads((tree / "index.json").read_text(encoding="utf-8"))
    if index["format"] != FORMAT:
        raise ValueError(f"Expected a Babyz asset tree in {tree}")
    rows = stock()
    sources = index["modules"] + index["files"]
    expected = {row["tree"]: row for row in rows}
    if len(sources) != len(rows) or {s["tree"] for s in sources} != expected.keys():
        raise ValueError("Babyz asset list differs from the stock file list")
    for row in sources:
        check_row(row, expected[row["tree"]])
    registered = kinds()
    try:
        pictures.warm(tree, index)
        sounds_flac.warm(tree, index)
        for row in index["modules"]:
            folder, name = row["tree"], row["install"]
            doc = json.loads((tree / folder / "module.json").read_text(encoding="utf-8"))
            check_row(doc, {key: row[key] for key in ("install", "size", "sha256")})
            original = read_stock(game_dir, row) if game_dir else None
            if folder == "program":
                files = program_files(tree, doc, registered, original)
                if output:
                    for path, data in files.items():
                        write(output / path, data)
            else:
                data = module_bytes(tree, folder, doc, registered)
                if original is not None and original != data:
                    raise ValueError(f"{name} differs from the installation")
                if output:
                    write(output / name, data)
        for row in index["files"]:
            data = (tree / row["tree"]).read_bytes()
            if len(data) != row["size"] or sha256(data).hexdigest() != row["sha256"]:
                raise ValueError(f"{row['tree']} differs from its recorded bytes")
            if game_dir and row.get("origin") != "reframed" and data != read_stock(game_dir, row):
                raise ValueError(f"{row['tree']} differs from the installation")
            if output:
                write(output / row["install"], data)
    finally:
        pictures.forget()
        sounds_flac.forget()
    return len(sources)


def source_directory(tree: Path = TREE, out: Path = BUILD) -> Path:
    """The house command can use the same rebuilt files until a named input changes."""
    if not (tree / "index.json").is_file():
        raise ValueError("Check out resources/babyz or set BABYZ_GAME_DIR to use a local installation.")
    marker = out / "babyz-build.json"
    record = json.loads(marker.read_bytes()) if marker.is_file() else {}
    source = out / "source"
    if record.get("format") == FORMAT and record.get("tree") == tree_signature(tree):
        saved = record["source"]
        actual = {p.relative_to(source).as_posix(): p for p in source.rglob("*") if p.is_file()}
        required = [PLEDGE_FILE, f"{BITMAPS}/{CERTIFICATE}.dib", *(hand_path(n) for n in HOUSE_HANDS)]
        if all(path in saved for path in required) and actual.keys() == saved.keys() and all(
                not p.is_symlink() and sha256(p.read_bytes()).hexdigest() == saved[name]
                for name, p in actual.items()):
            return source
    build(tree, out, bundle=(out / "house").is_dir())
    return source


def build(tree: Path = TREE, out: Path = BUILD, *, bundle: bool = True) -> int:
    """Build in a clean directory so a stray installed toy or saved room cannot enter the house."""
    out.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=out.parent) as temp:
        stage = Path(temp) / "built"
        count = reconstruct(tree, stage / "source")
        if bundle:
            from tools.babyz.assets.bundle import bundle as write_bundle
            from tools.babyz.house_browser import write_house_page
            # Only the reconstructed arrangements supply records. Keep intermediate FLACs out of the house.
            songs = Path(temp) / "records"
            renderer = Path(__file__).resolve().parents[1] / "render_songs.mjs"
            subprocess.run(["node", renderer, songs, "--builtin", "--game-dir", stage / "source"], check=True)
            write_house_page(stage / "source", stage / "house", hosted=True, voice=True, songs=songs)
            # The chooser accepts this exact stock page, never a private prepared save.
            digest = sha256((stage / "house/index.html").read_bytes()).hexdigest()
            write(stage / "house/stock-house.sha256", digest.encode("ascii"))
            write_bundle(tree, stage / "bundle", packets=True, songs=songs)
        marker = "babyz-build.json"
        files = sorted(p.relative_to(stage).as_posix() for p in stage.rglob("*") if p.is_file())
        hashes = {path.removeprefix("source/"): sha256((stage / path).read_bytes()).hexdigest()
                  for path in files if path.startswith("source/")}
        record = {"format": FORMAT, "tree": tree_signature(tree), "source": hashes, "files": files}
        (stage / marker).write_bytes((json.dumps(record, indent=1) + "\n").encode())
        previous = Path(temp) / "previous"
        if out.exists():
            old = json.loads((out / marker).read_bytes()) if (out / marker).is_file() else {}
            known = set(old.get("files", [])) | {marker}
            bundle_manifest = out / "bundle/manifest.json"
            has_bundle = (bundle_manifest.is_file() and not bundle_manifest.is_symlink()
                          and json.loads(bundle_manifest.read_bytes()).get("format") == "babyz-bundle-v1")

            def allowed_existing(path: Path) -> bool:
                rel = path.relative_to(out).as_posix()
                if rel in known or (has_bundle and rel == "bundle/manifest.json"):
                    return True
                if has_bundle and rel.startswith("bundle/"):
                    stem, dot, suffix = rel.removeprefix("bundle/").partition(".")
                    return dot == "." and suffix == "bin" and len(stem) == 64 and all(c in "0123456789abcdef" for c in stem)
                return False

            if (old.get("format") != FORMAT and not (not old and has_bundle)) or any(
                    p.is_symlink() or p.is_file() and not allowed_existing(p)
                    for p in out.rglob("*")):
                raise ValueError(f"Choose a new Babyz build directory: {out}")
            out.rename(previous)
        try:
            stage.rename(out)
        except OSError:
            if previous.exists():
                previous.rename(out)
            raise
    return count
