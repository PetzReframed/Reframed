"""resources/petz/ -> the exact files the runtime reads, in an asset directory (build/resources/petz/: native-application/, help/,
the font packets, the voice vocabulary, the bunny sounds' notice, build.json).

The game's files are made from the tree in memory (tools/petz/assets/source.py) and none of them is written: every module
is put back together from its pe parts and its kinds' files and must match the SHA-256 in its module.json, every
plain file its index row, and the packets come from program/ by recipe and must pass the runtime's own decoders.
The bundle, the help packet and the voice vocabulary are made from them.
"""

from __future__ import annotations

from hashlib import sha256
import json
import os
from pathlib import Path
import shutil

from tools.petz.assets import fonts, pictures, sounds_flac, tables
from tools.petz.assets.kinds import RAW, Entry, is_preview
from tools.petz.assets.pe import join
from tools.petz.assets.tree import GAME_ROOT, indexed_files

BUILD_ROOT = GAME_ROOT.parents[1] / "build" / "resources" / "petz"


class BuildError(ValueError):
    """The tree does not make the bytes its records promise."""


def digest(data: bytes) -> str:
    return sha256(data).hexdigest()


def place(folder: str, path: str, shared: dict) -> str:
    """Where a module file is stored, relative to the tree: in its module's folder, or where the module's shared map
    says its copy is (a pe/ part stored once; a file kept outside the tree, tree.py OUTSIDE)."""
    return shared.get(path) or f"{folder}/{path}"


def read_file(game: Path, folder: str, path: str, shared: dict) -> bytes:
    """A module file, following the module's shared map to the stored copy."""
    return (game / place(folder, path, shared)).read_bytes()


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
        files = sounds_flac.waves(game, folder, doc["entries"], files)  # a .flac as the .wav it rebuilds, checked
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
          voice: bool = True, log=print) -> dict:
    game, out = Path(game).resolve(), Path(out).resolve()
    index = json.loads((game / "index.json").read_text(encoding="utf-8"))
    out.mkdir(parents=True, exist_ok=True)
    try:
        log(f"Unpacked {pictures.warm(game, index)} pictures")
        log(f"Unpacked {sounds_flac.warm(game, index)} sounds")
        return _build(game, out, index, bundle, media, voice, log)
    finally:
        pictures.forget()
        sounds_flac.forget()


def _build(game: Path, out: Path, index: dict, bundle: bool, media: bool, voice: bool, log) -> dict:
    expected = {}  # generated path -> sha256
    from server.petz.import_assets import HELP_PACKET, check_project_file, help_packet
    from tools.petz.assets.source import store as tree_store
    if not (game / "program" / "module.json").is_file():
        raise BuildError("program/ is missing")
    store = tree_store(game)  # the game's files, made from the tree in memory; none is written
    source = store.root.source
    for name in source.names():
        # Every module put together, every plain file and packet made, each checked against its record; what the
        # runtime decodes at startup (the packets, the Case skin, the Petz 4 rows) also by its own decoder.
        check_project_file(name, source.read(name))
    log(f"Made {len(source.modules)} modules, {len(source.files)} plain files and {len(source.packets)} packets in memory")
    made = fonts.join({path: (game / "fonts" / path).read_bytes() for path in index["fonts"]["files"]})
    for row in index["fonts"]["packets"]:
        data = made[row["target"]]
        if len(data) != row["size"] or digest(data) != row["sha256"]:
            raise BuildError(f"fonts/ does not make {row['target']} exactly")
        write(out / row["target"], data)
        expected[row["target"]] = row["sha256"]
    from tools.petz.assets.edit import overlay
    edits = overlay(game)  # accepted edits, as the game's code would read them to follow them
    if edits:
        data = (json.dumps(edits, indent=1, sort_keys=True) + "\n").encode("utf-8")
        write(out / "accepted-edits.json", data)
        expected["accepted-edits.json"] = digest(data)
        log(f"The tree records accepted edits: {len(edits['containers'])} containers, {len(edits['files'])} files, "
            f"{len(edits['program'])} program resources (accepted-edits.json)")
    else:
        (out / "accepted-edits.json").unlink(missing_ok=True)
    from tools.petz.bundle_jxl import FormError, help_pictures
    try:  # the help's pictures as the tree's JPEG XL pictures, never as BMP (tools/petz/bundle_jxl.py)
        help_bytes = help_pictures(help_packet(store.root), game)
    except FormError as error:
        raise BuildError(str(error)) from error
    write(out / HELP_PACKET, help_bytes)
    expected[HELP_PACKET] = digest(help_bytes)
    # What python -m server.petz.runtime_assets copies besides the bundle and the help, so that it needs neither the tree nor
    # the game's files: the vocabulary of the voice commands (two TXT resources) and the bunny sounds' notice.
    from server.petz.native_voice_resources import native_voice_resources
    from server.petz.runtime_assets import BUNNY_NOTICE, VOCABULARY, canonical, validate_vocabulary
    vocabulary = {"resources": native_voice_resources(store.resource_root)}
    validate_vocabulary(vocabulary)
    for name, data in ((VOCABULARY, canonical(vocabulary)), (BUNNY_NOTICE, source.read("bunny-sounds/LICENSE.md"))):
        write(out / name, data)
        expected[name] = digest(data)
    removed = prune(out, "help", expected) + prune(out, "notices", expected)
    if media:
        from server.petz.audio import AudioAssets, export_audio
        from server.petz.textures import export_textures
        audio = export_audio(store, AudioAssets(out / "audio"))
        textures, missing = export_textures(store, out / "textures")
        log(f"Converted {audio} WAVs and {textures} texture PNGs")
        imported = index["sourceManifest"]
        recorded = (imported["audioCount"], imported["textureCount"], imported["unavailableTextures"])
        if (audio, textures, missing) != recorded:
            # The import's figures are kept byte for byte (the runtime does not read them); the recorded audioCount
            # predates the legacy toys and clothes, which add their own sounds.
            log(f"note: the import recorded {recorded[0]} WAVs, {recorded[1]} texture PNGs and "
                f"{len(recorded[2])} missing textures; this tree converts {audio}, {textures} and {len(missing)}")
    if bundle:
        from server.petz.native_application_bundle import export_application_bundle, manifest_files
        from server.petz.native_application_resources import application_startup_payload
        from server.petz.native_font_transport import load_native_font_packet
        from tools.petz.bundle_jxl import tree_pictures
        payload = application_startup_payload(store, fonts=load_native_font_packet(out / "native-application-fonts.json"))
        # The byte files that hold the tree's pictures are written only as their JPEG XL forms (tools/petz/bundle_jxl.py).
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
    from server.petz.voice_engine import VOICE_ROOT
    if voice and (out / "voice").resolve() != VOICE_ROOT.resolve():
        # The speech engines are project files, not game assets: a copy makes out a complete asset directory.
        log(f"Mirrored {mirror(VOICE_ROOT, out / 'voice')} changed voice files from {VOICE_ROOT}")
    stamp = {"format": FORMAT, "tree": tree_signature(game), "bundle": bundle, "media": media,
             "files": expected, "removed": removed}
    write(out / "build.json", (json.dumps(stamp, indent=1, sort_keys=True) + "\n").encode("utf-8"))
    return stamp


# build.json of a build that writes none of the game's files (v1 builds wrote them under source/).
FORMAT = "petz-build-v2"
# Generated folders a build owns inside its asset directory. Everything else there (voice, the viewer's
# audio/ and textures/ caches, the source/ an earlier build wrote, files of other tools) is never removed.
OWNED = ("help", "notices", "native-application")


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


def ensure_built(out: Path, game: Path = GAME_ROOT, log=print) -> bool:
    """Make the asset directory from resources/petz/ when it has no build of this format yet (build.json), or when the tree
    changed since its build. Returns whether it built.
    A code change to a packet or bundle layout needs an explicit `python -m tools.petz.assets build`."""
    out, game = Path(out), Path(game)
    if not (game / "index.json").is_file():
        return False
    stamp = out / "build.json"
    if stamp.is_file():
        recorded = json.loads(stamp.read_text(encoding="utf-8"))
        if (recorded.get("format") == FORMAT and recorded.get("tree") == tree_signature(game) and recorded.get("bundle")
                and all((out / name).is_file() for name in recorded["files"])):
            return False
    log(f"Building {out} from {game} (python -m tools.petz.assets build)")
    build(game, out, log=log)
    return True
