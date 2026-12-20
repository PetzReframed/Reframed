"""Original installation (+ the project's additions) -> resources/petz/: module folders, plain files, index, README."""

from __future__ import annotations

from hashlib import sha256
import json
from pathlib import Path
import os

from tools.petz.assets import fonts, packets, pictures, sounds_flac, tables
from tools.petz.assets.index import write_index
from tools.petz.assets.kinds import is_preview, kind_for, kinds as registered_kinds, owns
from tools.petz.assets.pe import read_pe, split
from tools.petz.assets.tree import FONTS, GAME_ROOT, OUTSIDE, RESTORED_ROWS, indexed_files, order_key, tree_files, tree_path

PROGRAM = "Petz 5.exe"
FORMAT = "petz-module-v1"


class ExtractError(ValueError):
    """The installation or the project files are not the verified ones."""


def digest(data: bytes) -> str:
    return sha256(data).hexdigest()


def inventory(game_dir: Path, tree: Path) -> tuple[dict, list]:
    """Every file the tree holds as (install key, bytes, origin, manifest row), plus the project source manifest.
    Files of the installation are read from it; the files it lacks (legacy downloads, port additions, the font
    packets) and the source manifest from the existing tree, made in memory (tools/petz/assets/source.py)."""
    from tools.petz.assets.source import Source
    existing = Source(tree)
    manifest = json.loads(existing.read("manifest.json"))
    rows = []
    for key, row in manifest["files"].items():
        if key in packets.SOURCES:
            continue
        installed = game_dir / key
        data = installed.read_bytes() if installed.is_file() else None
        origin = "installation"
        if data is None or digest(data) != row["sha256"]:
            data = existing.read(key)
            origin = "legacy download" if "provenance" in row else "port addition"
        if len(data) != row["size"] or digest(data) != row["sha256"]:
            raise ExtractError(f"{key} differs from the project source manifest")
        rows.append((key, data, origin, {k: v for k, v in row.items() if k not in ("size", "sha256")}))
    exe = (game_dir / PROGRAM).read_bytes()
    if digest(exe) != manifest["commands"]["sourceSha256"]:
        raise ExtractError(f"{PROGRAM} is not the verified original executable")
    rows.append((PROGRAM, exe, "installation", None))
    for name in existing.names():
        if name.startswith("bunny-sounds/"):
            rows.append((name, existing.read(name), "port addition", None))
    made = fonts.join({path: (Path(tree) / "fonts" / path).read_bytes() for path in existing.index["fonts"]["files"]})
    for name in FONTS:
        rows.append((name, made[name], "port addition", None))
    return manifest, rows


def target(key: str) -> str | None:
    """Where the build writes a file, relative to the generated asset directory (None: not written)."""
    if key == PROGRAM:
        return None
    return f"source/{key}"


def program_tables(exe: bytes, manifest: dict) -> dict:
    """{tree file: (json bytes, original bytes, where)} for the two data tables of Petz 5.exe."""
    commands = manifest["commands"]
    command_bytes = exe[commands["offset"]:commands["offset"] + commands["length"]]
    remap = manifest["textureRemap"]
    module = read_pe(exe, resources=False)
    hits = [s for s in module.sections if s.rva <= remap["rva"] and remap["rva"] + remap["length"] <= s.rva + s.size]
    if len(hits) != 1:
        raise ExtractError("texture remap tables are not inside one section")
    offset = hits[0].offset + remap["rva"] - hits[0].rva
    remap_bytes = exe[offset:offset + remap["length"]]
    return {tables.SCRIPT_COMMANDS: (tables.script_commands_json(command_bytes), command_bytes,
                                     {"offset": commands["offset"]}),
            tables.TEXTURE_REMAP: (tables.texture_remap_json(remap_bytes), remap_bytes,
                                   {"rva": remap["rva"], "offset": offset})}


def convert(module, registered: list) -> tuple[dict, dict, dict, set]:
    """Run the kinds over a module's entries: ({path: bytes}, {entry: kind module}, {path: KIND}, the paths whose
    bytes are bitmaps the tree stores as JPEG XL: named <stem>.jxl here, packed by the caller)."""
    by_kind: dict = {}
    for entry in module.entries:
        by_kind.setdefault(kind_for(entry.type, registered), []).append(entry)
    files, owner, lower, groups, held = {}, {}, {}, {}, set()
    for kind, entries in by_kind.items():
        out = kind.to_files(entries)
        held |= pictures.rename(out, entries)
        for path, payload in out.items():
            if not isinstance(path, str) or not isinstance(payload, bytes) or not owns(kind, path) or ".." in path.split("/"):
                raise ExtractError(f"{kind.__name__}: {path!r} is not a file inside {kind.KIND}/ or {kind.KIND}.json")
            if lower.setdefault(path.lower(), path) != path or path in files:
                raise ExtractError(f"{entries[0].module}: two files named {path!r} (ignoring case)")
            groups[path] = kind.KIND
        for entry in entries:
            if entry.file not in out:
                raise ExtractError(f"{kind.__name__}: {entry.module} {entry.key} names no written file")
            json.dumps(entry.note)
            owner[entry] = kind
        files.update(out)
    return files, owner, groups, held


class Placer:
    """Writes module folders and plain files into a tree and collects their index rows ("modules", "files",
    "assets"), in the order it is given them. Only the opaque pe/ parts are stored once (stored: (group, sha256) ->
    tree path of the first copy); every asset file is written where its module puts it, so no name or folder a
    person looks for goes missing, and an identical earlier file is only noted (index "sameAs")."""

    def __init__(self, out: Path, registered: list, stored: dict | None = None, written: set | None = None):
        self.out, self.registered = out, registered
        self.stored = {} if stored is None else stored
        self.written = set() if written is None else written
        self.rows = {"modules": [], "files": [], "assets": []}
        self.palettes: dict = {}  # colour tables of the pictures written (index.json "pictures")
        self.sounds = 0  # sounds written as FLAC (index.json "sounds")

    def store(self, path: str, payload: bytes, group: str) -> tuple[str | None, bool]:
        """(the first file of this group with the same bytes, whether this one is not written)."""
        first = self.stored.setdefault((group, digest(payload)), path)
        if group == "pe" and first != path:
            return first, True
        put(self.out / path, payload, self.written)
        return (first if first != path else None), False

    def plain(self, tree: str, key: str, data: bytes, origin: str, row: dict | None) -> None:
        stored, picture, held, sound = data, None, None, None
        if tree.lower().endswith(".wav") and sounds_flac.packs(data):  # a PCM sound is stored as FLAC where that is smaller
            made = sounds_flac.pack([data])[0]
            if not isinstance(made, sounds_flac.SoundError) and len(made[1]) < len(data):
                tree, stored, sound = sounds_flac.stored_name(tree), made[1], sounds_flac.compact(made[0])
                self.sounds += 1
        if tree.lower().endswith(".bmp") and pictures.packs(data):  # a bitmap is stored as JPEG XL
            tree = pictures.stored_name(tree)
            files = {tree: data}
            picture = pictures.store(files, {tree}, self.palettes)[tree]
            stored = files[tree]
        if pictures.restored_rows(tree):  # the bitmaps its rows carry are pictures of their own
            stored, held, files = pictures.restored_store(data, self.palettes, tree)
            for path, jxl in files.items():
                put(self.out / path, jxl, self.written)
        same, _ = self.store(tree, stored, "file")
        entry = {"tree": tree, "install": key, "target": target(key), "origin": origin,
                 "size": len(data), "sha256": digest(data)}
        if key.startswith(("bunny-sounds/", RESTORED_ROWS + "/")):
            entry.pop("install")
        if row:
            entry["manifest"] = row
        if same:
            entry["sameAs"] = same
        if picture:
            entry["picture"] = picture
        if held:
            entry["pictures"] = held
        if sound:
            entry["sound"] = sound
        self.rows["files"].append({k: v for k, v in entry.items() if v is not None})

    def module(self, tree: str, key: str, data: bytes, origin: str, row: dict | None, module, manifest: dict,
               *, program_data: dict | None = None) -> dict:
        """Convert a read module (entries with module, install, note and file set) into its folder; returns its doc."""
        files, owner, groups, held = convert(module, self.registered)
        records = pictures.store(files, held, self.palettes)
        heard = sounds_flac.rename(files, module.entries)  # a PCM sound as <NAME>.flac where that is smaller
        for path in heard:
            groups[path] = groups.pop(path[:-len(sounds_flac.SUFFIX)] + ".wav")
        sounds = sounds_flac.store(files, heard)
        self.sounds += len(sounds)
        for entry in module.entries:
            entry.picture = records.get(entry.file)
            entry.sound = sounds.get(entry.file)
        doc = {"format": FORMAT, "install": key, "origin": origin, "size": len(data), "sha256": digest(data)}
        if row:
            doc["manifest"] = row
        if key == PROGRAM or program_data is not None:
            doc["pe"] = None
            doc["tables"] = []
            if program_data is None:
                program_data = program_tables(data, manifest)
            for path, (text, original, where) in program_data.items():
                files[path] = text
                groups[path] = "tables"
                doc["tables"].append({"file": path, **where, "size": len(original), "sha256": digest(original)})
        else:
            description, parts = split(module)
            doc["pe"] = description
            for path, payload in parts.items():
                files[path] = payload
                groups[path] = "pe"
        doc["entries"] = [entry_row(entry, owner[entry]) for entry in module.entries]
        shared_map = {}
        resources_in = {}
        for entry in module.entries:
            resources_in.setdefault(entry.file, []).append(entry)
        for path in sorted(files, key=str.lower):
            payload = files[path]
            if is_preview(path):  # derived: written for viewing, never shared, tracked or indexed
                put(self.out / tree / path, payload, self.written)
                continue
            if key == PROGRAM and f"{tree}/{path}" in OUTSIDE:  # kept once outside the tree: written there, never in the module folder
                same, shared = OUTSIDE[f"{tree}/{path}"], True
                put(self.out / same, payload, self.written)
            else:
                same, shared = self.store(f"{tree}/{path}", payload, groups[path])
            if shared:
                shared_map[path] = same
            self.rows["assets"].append(asset_row(tree, path, groups[path], payload, resources_in.get(path, []),
                                                 same, shared))
        if shared_map:
            doc["shared"] = shared_map
        put(self.out / tree / "module.json", module_json(doc), self.written)
        if key == PROGRAM:
            for path, payload in outside_records(tree, doc, self.palettes).items():
                put(self.out / path, payload, self.written)
        self.rows["modules"].append({"tree": tree, "install": key, "target": None if program_data is not None else target(key), "origin": origin,
                                     "size": len(data), "sha256": digest(data)})
        return doc


def entry_row(entry, kind) -> dict:
    """A resource's line in module.json."""
    row = {"type": entry.type, "name": entry.name, "language": entry.language, "codepage": entry.codepage,
           "rva": entry.rva, "size": entry.size, "sha256": entry.sha256, "kind": kind.KIND, "file": entry.file}
    if entry.note:
        row["note"] = entry.note
    if entry.picture:
        row["picture"] = entry.picture
    if entry.sound:
        row["sound"] = entry.sound
    return row


def asset_row(tree: str, path: str, group: str, payload: bytes, held: list, same: str | None = None,
              shared: bool = False) -> dict:
    """A module file's row in index.json "assets"."""
    asset = {"path": f"{tree}/{path}", "module": tree, "kind": group, "size": len(payload), "sha256": digest(payload)}
    if held:
        asset["resources"] = [[e.type, e.name, e.language] for e in held]
        labels = [e.note.get("label") for e in held if isinstance(e.note.get("label"), str)]
        if labels:
            asset["label"] = labels[0]
    if same:
        asset["storedAt" if shared else "sameAs"] = same
    return asset


def outside_records(tree: str, doc: dict, table: dict) -> dict:
    """{place: bytes} of index.json beside a module's files kept outside the tree (tree.py OUTSIDE), one per folder:
    for each file the resource it is and, for a picture, its full recipe (table: the tree's colour tables), so that
    a reader without the tree can use the file. A folder holds the files of one module."""
    folders: dict = {}
    for row in doc["entries"]:
        where = OUTSIDE.get(f"{tree}/{row['file']}")
        if where:
            folder, name = where.rsplit("/", 1)
            item = {"file": name, "module": tree, "path": row["file"],
                    **{key: row[key] for key in ("type", "name", "language", "size", "sha256")}}
            if "picture" in row:
                item["picture"] = pictures.expand(row["picture"], table)
            folders.setdefault(folder, []).append(item)
    return {f"{folder}/index.json": (json.dumps({"format": "petz-outside-files-v1", "files": items}, indent=1) + "\n").encode("utf-8")
            for folder, items in folders.items()}


def read_module(tree: str, key: str, data: bytes):
    module = read_pe(data)
    for entry in module.entries:
        entry.module, entry.install, entry.note, entry.file = tree, key, {}, None
    return module


def extract(game_dir: Path, out: Path = GAME_ROOT, tree: Path | None = None) -> dict:
    """The installation (+ the files it lacks, from the existing tree: tree, default out itself, read in memory before
    anything is written) -> the tree in out."""
    pictures.encoder()  # its bitmaps are stored with libjxl's tools: refused before anything is written without them
    sounds_flac.encoder()  # and its PCM sounds with the reference flac program
    game_dir, out = Path(game_dir).resolve(), Path(out).resolve()
    manifest, rows = inventory(game_dir, Path(tree).resolve() if tree is not None else out)
    font_packets = {key: data for key, data, _, _ in rows if key in FONTS}
    rows = [row for row in rows if row[0] not in FONTS]
    registered = registered_kinds()
    # Written in place: unchanged files are left alone; files the previous index listed that the tree no longer has
    # are removed. Nothing else under resources/petz/ (voice/, other tools' files) is touched.
    previous = previous_files(out)
    items = sorted(((tree_path(key), key, data, origin, row) for key, data, origin, row in rows),
                   key=lambda item: order_key(item[0]))
    modules = {tree: read_module(tree, key, data) for tree, key, data, _, _ in items if data[:2] == b"MZ"}
    everything = [entry for module in modules.values() for entry in module.entries]
    for kind in registered:
        if hasattr(kind, "prepare"):
            kind.prepare(everything)
    placer = Placer(out, registered)
    index = {"format": "petz-game-index-v1", **placer.rows,
             "packets": {name: {"source": manifest["files"][name]["source"]} for name in packets.SOURCES},
             "sourceManifest": {key: value for key, value in manifest.items() if key != "files"},
             "fonts": {"files": [], "packets": [{"target": name, "size": len(data), "sha256": digest(data)}
                                               for name, data in font_packets.items()]}}
    font_files = fonts.split(font_packets)  # one file per font (tools/petz/assets/fonts.py); build joins the packets
    if fonts.join(font_files) != font_packets:
        raise ExtractError("the font packets do not come back from their split files")
    for path, payload in sorted(font_files.items()):
        put(out / "fonts" / path, payload, placer.written)
        index["fonts"]["files"].append(path)
    for tree, key, data, origin, row in items:
        if tree in modules:
            placer.module(tree, key, data, origin, row, modules[tree], manifest)
        else:
            placer.plain(tree, key, data, origin, row)
    written = placer.written
    index["pictures"] = {"format": pictures.FORMAT, "palettes": dict(sorted(placer.palettes.items()))}
    if placer.sounds:
        index["sounds"] = {"format": sounds_flac.FORMAT}
    for name, payload in write_index(index, registered).items():
        put(out / name, payload, written)
    from server.petz.import_assets import installation_packets
    recipes = derive_recipes(installation_packets(game_dir), modules["program"], out)
    stale = {path for path in previous if path not in written}
    stale |= {path for path in tree_files(out) if is_preview(path.name) and path not in written}
    for path in sorted(stale):
        if path.is_file():
            path.unlink()
    for path in sorted({p for p in stale for p in p.parents if out in p.parents}, reverse=True):
        if path.is_dir() and not any(path.iterdir()):
            path.rmdir()
    packets.save(recipes)
    return index


def previous_files(out: Path) -> set:
    """The files the tree's previous index says extract wrote (none when there is no index yet)."""
    return set(indexed_files(out))


def put(path: Path, payload: bytes, written: set) -> None:
    """Write a file of the tree unless it already holds these bytes."""
    written.add(path)
    if path.is_file() and path.stat().st_size == len(payload) and path.read_bytes() == payload:
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_name(path.name + ".part")
    temporary.write_bytes(payload)
    os.replace(temporary, path)


def module_json(doc: dict) -> bytes:
    """module.json with one resource entry per line."""
    head = {key: value for key, value in doc.items() if key != "entries"}
    text = json.dumps(head, indent=2, ensure_ascii=False)[:-2]
    entries = ",\n".join("    " + json.dumps(row, ensure_ascii=False) for row in doc["entries"])
    return (text + ',\n  "entries": [\n' + entries + "\n  ]\n}\n").encode("utf-8")


def derive_recipes(installed: dict, program, out: Path) -> dict:
    """Recipes for the packets installed (the installation's, made in memory) from program/'s resources and tables and
    the tree's text files."""
    recipes = {}
    tables_json = json.loads((out / "program" / "module.json").read_text(encoding="utf-8"))["tables"]
    table_bytes = {}
    for row in tables_json:
        text = (out / "program" / row["file"]).read_bytes()
        table_bytes[Path(row["file"]).stem] = tables.CODECS[row["file"]](text)
    for name, spec in packets.SOURCES.items():
        packet = installed[name]
        candidates = [({"resource": [e.type, e.name, e.language]}, e.data) for e in program.entries
                      if e.type in spec.get("types", ())]
        candidates += [({"table": table}, table_bytes[table]) for table in spec.get("tables", ())]
        candidates += [({"file": path}, (out / path).read_bytes()) for path in spec.get("files", ())]
        parts = packets.derive(packet, candidates)
        lookup = {tuple(part["resource"]): data for part, data in candidates if "resource" in part}
        made = packets.assemble(parts, lambda key: lookup[key], lambda table: table_bytes[table],
                                lambda path: (out / path).read_bytes())
        if made != packet:
            raise ExtractError(f"recipe for {name} does not rebuild it")
        recipes[name] = parts
    return recipes
