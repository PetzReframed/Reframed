"""assets/ -> the exact files the runtime reads, in an asset directory (build/assets/: source/, native-application/,
help/, the font packets, build.json).

Every module is put back together from its pe parts and its kinds' files and must match the SHA-256 in its
module.json; the packets come from program/ by recipe and must pass the runtime's own decoders (the source
tree is loaded with petz.import_assets.load_project_assets, as the server does at startup).
"""

from __future__ import annotations

from hashlib import sha256
import json
import os
from pathlib import Path
import shutil

from tools.assets import fonts, packets, pictures, tables
from tools.assets.kinds import RAW, Entry, is_preview, kinds as registered_kinds
from tools.assets.pe import join
from tools.assets.tree import GAME_ROOT, indexed_files

BUILD_ROOT = GAME_ROOT.parent / "build" / "assets"


class BuildError(ValueError):
    """The tree does not make the bytes its records promise."""


def digest(data: bytes) -> str:
    return sha256(data).hexdigest()


def read_file(game: Path, folder: str, path: str, shared: dict) -> bytes:
    """A module file, following the module's shared map to the stored copy."""
    copy = shared.get(path)
    return (game / copy).read_bytes() if copy else (game / folder / path).read_bytes()


def module_payloads(game: Path, folder: str, doc: dict, registered: list, only: set | None = None) -> tuple[list, dict]:
    """(entries, {entry: resource bytes}) of a module folder, every resource checked against module.json; with only
    (a set of KINDs), just the resources those kinds wrote."""
    shared = doc.get("shared", {})
    entries = []
    for row in doc["entries"]:
        entries.append(Entry(row["type"], row["name"], row["language"], row["codepage"], None, row["file"],
                             row.get("note", {}), folder, doc["install"], row["size"], row["sha256"], rva=row["rva"]))
    for entry in entries:
        entry.module_entries = entries
    groups: dict = {}
    by_name = {kind.KIND: kind for kind in registered} | {RAW.KIND: RAW}
    for entry, row in zip(entries, doc["entries"]):
        # The kind that wrote the file reads it back, whatever kind claims the type now (extract converts).
        if row["kind"] not in by_name:
            raise BuildError(f"{folder}: {entry.key} was written by kind {row['kind']!r}, which is not registered")
        if only is None or row["kind"] in only:
            groups.setdefault(by_name[row["kind"]], []).append(entry)
    payloads = {}
    for kind, members in groups.items():
        names = set()
        directory = game / folder / kind.KIND
        if directory.is_dir():  # previews are derived and untracked: the build never reads them
            names |= {p.relative_to(game / folder).as_posix() for p in directory.rglob("*")
                      if p.is_file() and not is_preview(p.name)}
        if (game / folder / f"{kind.KIND}.json").is_file():
            names.add(f"{kind.KIND}.json")
        names |= {path for path in shared if path.startswith(kind.KIND + "/") or path == kind.KIND + ".json"}
        files = {path: read_file(game, folder, path, shared) for path in sorted(names)}
        files = pictures.bitmaps(game, folder, doc["entries"], files)  # a .jxl as the bitmap it rebuilds, checked
        result = kind.from_files(files, members)
        for entry in members:
            data = result.get(entry)
            if data is None or len(data) != entry.size or digest(data) != entry.sha256:
                raise BuildError(f"{folder}: {entry.key} from {entry.file!r} differs from the recorded resource")
            payloads[entry] = data
    return entries, payloads


def module_bytes(game: Path, folder: str, doc: dict, registered: list) -> bytes:
    entries, payloads = module_payloads(game, folder, doc, registered)
    shared = doc.get("shared", {})
    pe = doc["pe"]
    parts = {}
    for path, checksum in pe["sha256"].items():
        data = read_file(game, folder, path, shared)
        if digest(data) != checksum:
            raise BuildError(f"{folder}/{path} differs from its recorded part")
        parts[path] = data
    data = join(pe, parts, entries, payloads)
    if len(data) != doc["size"] or digest(data) != doc["sha256"]:
        raise BuildError(f"{folder} does not rebuild {doc['install']} exactly")
    return data


def program_parts(game: Path, doc: dict, registered: list) -> tuple[dict, dict]:
    """program/: ({(type, name, language): bytes}, {table name: bytes})."""
    entries, payloads = module_payloads(game, "program", doc, registered)
    resources = {entry.key: payloads[entry] for entry in entries}
    shared = doc.get("shared", {})
    found = {}
    for row in doc["tables"]:
        data = tables.CODECS[row["file"]](read_file(game, "program", row["file"], shared))
        if len(data) != row["size"] or digest(data) != row["sha256"]:
            raise BuildError(f"program/{row['file']} does not make the recorded table")
        found[Path(row["file"]).stem] = data
    return resources, found


def write(path: Path, data: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    if not path.is_file() or path.stat().st_size != len(data) or path.read_bytes() != data:
        temporary = path.with_name(path.name + ".part")
        temporary.write_bytes(data)
        os.replace(temporary, path)


def build(game: Path = GAME_ROOT, out: Path = BUILD_ROOT, *, bundle: bool = True, media: bool = False,
          voice: bool = True, replace_imported: bool = False, log=print) -> dict:
    game, out = Path(game).resolve(), Path(out).resolve()
    if imported(out) and not replace_imported:
        raise BuildError(f"{out} holds an imported asset tree (source/manifest.json without build.json); "
                         "pass --replace-imported to make it from assets/ instead")
    index = json.loads((game / "index.json").read_text(encoding="utf-8"))
    registered = registered_kinds()
    out.mkdir(parents=True, exist_ok=True)
    try:
        log(f"Unpacked {pictures.warm(game, index)} pictures")
        return _build(game, out, index, registered, bundle, media, voice, log)
    finally:
        pictures.forget()


def _build(game: Path, out: Path, index: dict, registered: list, bundle: bool, media: bool, voice: bool, log) -> dict:
    expected = {}  # generated path -> sha256
    manifest_files = {}
    program = None
    for row in index["modules"]:
        doc = json.loads((game / row["tree"] / "module.json").read_text(encoding="utf-8"))
        if doc["install"] != row["install"] or doc["sha256"] != row["sha256"]:
            raise BuildError(f"{row['tree']}: module.json and index.json disagree")
        if doc["pe"] is None:
            program = doc
            continue
        data = module_bytes(game, row["tree"], doc, registered)
        write(out / row["target"], data)
        expected[row["target"]] = doc["sha256"]
        if "manifest" in doc:
            manifest_files[doc["install"]] = {"size": len(data), "sha256": doc["sha256"], **doc["manifest"]}
    log(f"Rebuilt {len(expected)} modules")
    for row in index["files"]:
        data = pictures.plain(game, row)
        if len(data) != row["size"] or digest(data) != row["sha256"]:
            raise BuildError(f"{row['tree']} differs from its index record")
        write(out / row["target"], data)
        expected[row["target"]] = row["sha256"]
        if "manifest" in row:
            manifest_files[row["target"].removeprefix("source/")] = {"size": len(data), "sha256": row["sha256"], **row["manifest"]}
    made = fonts.join({path: (game / "fonts" / path).read_bytes() for path in index["fonts"]["files"]})
    for row in index["fonts"]["packets"]:
        data = made[row["target"]]
        if len(data) != row["size"] or digest(data) != row["sha256"]:
            raise BuildError(f"fonts/ does not make {row['target']} exactly")
        write(out / row["target"], data)
        expected[row["target"]] = row["sha256"]
    if program is None:
        raise BuildError("program/ is missing")
    resources, found = program_parts(game, program, registered)
    plain = {row["tree"]: row for row in index["files"]}
    for name, parts in packets.load().items():
        data = packets.assemble(parts, lambda key: resources[key], lambda table: found[table],
                                lambda path: (game / plain[path].get("storedAt", path)).read_bytes())
        write(out / "source" / name, data)
        expected[f"source/{name}"] = digest(data)
        manifest_files[name] = {"size": len(data), "sha256": digest(data), **index["packets"][name]}
    manifest = {**index["sourceManifest"], "files": manifest_files}
    data = json.dumps(manifest, indent=2, sort_keys=True).encode("utf-8")
    write(out / "source" / "manifest.json", data)
    expected["source/manifest.json"] = digest(data)
    from tools.assets.edit import overlay
    edits = overlay(game, out)  # accepted edits, as the game's code would read them to follow them
    if edits:
        data = (json.dumps(edits, indent=1, sort_keys=True) + "\n").encode("utf-8")
        write(out / "accepted-edits.json", data)
        expected["accepted-edits.json"] = digest(data)
        log(f"The tree records accepted edits: {len(edits['containers'])} containers, {len(edits['files'])} files, "
            f"{len(edits['program'])} program resources (accepted-edits.json)")
    else:
        (out / "accepted-edits.json").unlink(missing_ok=True)
    removed = prune(out, "source", expected)  # before the startup checks, which compare Resource/ with the manifest
    log(f"Wrote {len(index['files'])} plain files, {len(packets.load())} packets and source/manifest.json")
    from petz.import_assets import HELP_PACKET, help_packet, load_project_assets
    store = load_project_assets(out)  # the server's own startup checks, including every packet decoder
    from tools.bundle_jxl import FormError, help_pictures
    try:  # the help's pictures as the tree's JPEG XL pictures, never as BMP (tools/bundle_jxl.py)
        help_bytes = help_pictures(help_packet(out / "source"), game)
    except FormError as error:
        raise BuildError(str(error)) from error
    write(out / HELP_PACKET, help_bytes)
    expected[HELP_PACKET] = digest(help_bytes)
    removed += prune(out, "help", expected)
    if media:
        from petz.audio import AudioAssets, export_audio
        from petz.textures import export_textures
        audio = export_audio(store, AudioAssets(out / "audio"))
        textures, missing = export_textures(store, out / "textures")
        log(f"Converted {audio} WAVs and {textures} texture PNGs")
        recorded = (manifest["audioCount"], manifest["textureCount"], manifest["unavailableTextures"])
        if (audio, textures, missing) != recorded:
            # source/manifest.json keeps the import's figures byte for byte (the runtime does not read them); the
            # recorded audioCount predates the legacy toys and clothes, which add their own sounds.
            log(f"note: source/manifest.json records {recorded[0]} WAVs, {recorded[1]} texture PNGs and "
                f"{len(recorded[2])} missing textures; this tree converts {audio}, {textures} and {len(missing)}")
    if bundle:
        from petz.native_application_bundle import export_application_bundle, manifest_files
        from petz.native_application_resources import application_startup_payload
        from petz.native_font_transport import load_native_font_packet
        from tools.bundle_jxl import tree_pictures
        payload = application_startup_payload(store, fonts=load_native_font_packet(out / "native-application-fonts.json"))
        # The byte files that hold the tree's pictures are written only as their JPEG XL forms (tools/bundle_jxl.py).
        result = export_application_bundle(payload, out / "native-application", pictures=tree_pictures(game))
        files = manifest_files(result)
        for row in files:
            expected[f"native-application/{row['file']}"] = row["sha256"]
        expected["native-application/manifest.json"] = digest((out / "native-application" / "manifest.json").read_bytes())
        removed += prune(out, "native-application", expected)  # older packets no manifest of this build lists
        forms = sum("jxl" in row for row in result.get("bytes", {}).get("files", []))
        log(f"Wrote the application bundle: {len(files)} files, {forms} byte files as their JPEG XL forms")
    if removed:
        log(f"Removed {len(removed)} files this build did not make: " + ", ".join(removed))
    from petz.voice_engine import VOICE_ROOT
    if voice and (out / "voice").resolve() != VOICE_ROOT.resolve():
        # The speech engines are project files, not game assets: a copy makes out a complete asset directory.
        log(f"Mirrored {mirror(VOICE_ROOT, out / 'voice')} changed voice files from {VOICE_ROOT}")
    stamp = {"format": "petz-build-v1", "tree": tree_signature(game), "bundle": bundle, "media": media,
             "files": expected, "removed": removed}
    write(out / "build.json", (json.dumps(stamp, indent=1, sort_keys=True) + "\n").encode("utf-8"))
    return stamp


# Generated folders a build owns inside its asset directory. Everything else there (voice, the viewer's
# audio/ and textures/ caches, files of other tools) is never removed.
OWNED = ("source", "help", "native-application")


def prune(out: Path, folder: str, expected: dict) -> list:
    """Remove every file under out/folder (one of OWNED) that this build did not make: packets of older bundles,
    files the tree no longer has, leftovers of interrupted writes. Returns their paths relative to out."""
    if folder not in OWNED:
        raise ValueError(f"{folder!r} is not a folder the build owns")
    removed, root = [], out / folder
    for path in sorted(root.rglob("*"), reverse=True) if root.is_dir() else ():
        name = path.relative_to(out).as_posix()
        if path.is_file() and name not in expected:
            path.unlink()
            removed.append(name)
        elif path.is_dir() and not any(path.iterdir()):
            path.rmdir()
    return sorted(removed)


def mirror(source: Path, target: Path) -> int:
    """Make target hold exactly source's files (by size and modification time); returns the files copied."""
    wanted, copied = set(), 0
    for path in sorted(source.rglob("*")) if source.is_dir() else ():
        if not path.is_file() or path.name.endswith(".part") or path.name.startswith(".audio-"):
            continue
        name = path.relative_to(source)
        wanted.add(name)
        destination = target / name
        stat = path.stat()
        if destination.is_file() and (destination.stat().st_size, destination.stat().st_mtime_ns) == (stat.st_size, stat.st_mtime_ns):
            continue
        destination.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(path, destination)
        copied += 1
    for path in sorted(target.rglob("*"), reverse=True) if target.is_dir() else ():
        if path.is_file() and path.relative_to(target) not in wanted:
            path.unlink()
        elif path.is_dir() and not any(path.iterdir()):
            path.rmdir()
    return copied


def tree_signature(game: Path) -> str:
    """Changes when any file the tree's index lists (or the index itself) is added, removed, resized or rewritten."""
    rows = sorted(f"{p.relative_to(game).as_posix()}\t{p.stat().st_size}\t{p.stat().st_mtime_ns}"
                  for p in indexed_files(game) if p.is_file())
    return digest("\n".join(rows).encode("utf-8"))


def imported(out: Path) -> bool:
    """An asset directory holding a source tree this build did not make (petz.import_assets, or committed files)."""
    return (out / "source" / "manifest.json").is_file() and not (out / "build.json").is_file()


def ensure_built(out: Path, game: Path = GAME_ROOT, log=print) -> bool:
    """Make the asset directory from assets/ when it has no source tree yet, or when it is a generated one
    (build.json) and the tree changed since; an imported source tree is left as it is. Returns whether it built.
    A code change to a packet or bundle layout needs an explicit `python -m tools.assets build`."""
    out, game = Path(out), Path(game)
    if not (game / "index.json").is_file() or imported(out):
        return False
    stamp = out / "build.json"
    if stamp.is_file():
        recorded = json.loads(stamp.read_text(encoding="utf-8"))
        if (recorded.get("tree") == tree_signature(game) and recorded.get("bundle")
                and all((out / name).is_file() for name in recorded["files"])):
            return False
    log(f"Building {out} from {game} (python -m tools.assets build)")
    build(game, out, log=log)
    return True
