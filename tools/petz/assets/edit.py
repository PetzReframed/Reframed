"""python -m tools.petz.assets accept <path>...: take edited files of the asset tree into its records, so the build makes
the game's files from them.

Each named file is read back by the kind converter that wrote it and checked (tools/petz/assets/validate.py: a bitmap is
still an uncompressed Windows bitmap with the original's colour depth and palette, a sound is a WAVE the game's
decoder plays, JSON and every other kind make resource bytes that convert back to the same file). A picture is a
.jxl file (tools/petz/assets/pictures.py): one that a paint program saved is decoded with libjxl's djxl (PETZ_JXL_TOOLS),
put into the recorded bitmap's layout and palette, and stored again as the tree's own lossless stream. A BMP saved in a
picture's place (X.bmp beside X.jxl, named instead of it) is that picture's new bitmap: it is stored as X.jxl with its
recipe by libjxl's cjxl, checked to rebuild the BMP exactly, and the BMP is removed; without the tools nothing is taken.
A PCM sound is a .flac file (tools/petz/assets/sounds_flac.py) in the same way: a WAV saved in its place (X.wav beside
X.flac, named instead of it) is that sound's new .wav, stored as X.flac with its recipe by the reference flac program
(PETZ_FLAC_TOOLS), checked to rebuild the WAV exactly, and removed; an X.flac an audio editor saved is read by the
project's decoder, its samples become a plain .wav (44-byte header) and are stored again as the tree's own stream
(the original stream put back gives the original .wav). A place keeps its form: a .flac stays a .flac whatever its
size, a .wav a .wav.
The module is then
put together again: a resource that changed size gets a new place in the resource section (pe.relayout) and the parts
of the module that move are stored beside the original ones under pe/edited/, so the original parts stay as they
were. module.json and index.json record the new sizes and SHA-256 and, under "edited", the original ones; when every
edited file of a module is back to its original bytes, accept restores the original records.

The game's code pins the original bytes of most modules and of many files (tools/petz/assets/pins.py finds where): an
edit there cannot reach the game until that code follows accepted edits, so accept refuses it unless --force (for a
scratch tree). Code (pe/) is not an asset and cannot be accepted.
"""

from __future__ import annotations

from hashlib import sha256
import json
from pathlib import Path, PurePosixPath

from tools.petz.assets import fonts as font_files, pictures, sounds_flac, tables
from tools.petz.assets.add import load_index, mark_same, text_entries
from tools.petz.assets.build import BuildError, module_bytes, place, read_file
from tools.petz.assets.extract import asset_row, entry_row, module_json, outside_records, put
from tools.petz.assets.index import write_index
from tools.petz.assets.kinds import RAW, Entry, is_preview, kinds as registered_kinds
from tools.petz.assets.pe import read_pe, relayout, split
from tools.petz.assets.pins import pin_index, runtime_files
from tools.petz.assets.tree import GAME_ROOT, order_key
from tools.petz.assets.validate import check_plain, check_resource


class AcceptError(ValueError):
    """An edited file the records cannot take (yet)."""


def digest(data: bytes) -> str:
    return sha256(data).hexdigest()


def tree_relative(path: str | Path, game: Path) -> str:
    candidate = Path(path)
    for base in (Path.cwd(), game):
        full = (candidate if candidate.is_absolute() else base / candidate).resolve()
        if full.is_relative_to(game) and full.exists():
            return full.relative_to(game).as_posix()
        if full.is_relative_to(game.parent) and full.exists():  # beside the tree: a module file kept outside it
            return "../" + full.relative_to(game.parent).as_posix()
    raise AcceptError(f"{path} is not a file of the asset tree {game}")


def kind_files(game: Path, folder: str, kind, shared: dict) -> dict:
    """Every file of a kind in a module folder, as the build reads them (previews left out)."""
    names = set()
    directory = game / folder / kind.KIND
    if directory.is_dir():
        names |= {p.relative_to(game / folder).as_posix() for p in directory.rglob("*")
                  if p.is_file() and not is_preview(p.name) and not p.name.endswith(".part")}
    if (game / folder / f"{kind.KIND}.json").is_file():
        names.add(f"{kind.KIND}.json")
    names |= {path for path in shared if path.startswith(kind.KIND + "/") or path == kind.KIND + ".json"}
    return {path: read_file(game, folder, path, shared) for path in sorted(names)}


def module_entries(doc: dict, folder: str) -> list:
    entries = [Entry(row["type"], row["name"], row["language"], row["codepage"], None, row["file"],
                     json.loads(json.dumps(row.get("note", {}))), folder, doc["install"], row["size"], row["sha256"],
                     rva=row["rva"]) for row in doc["entries"]]
    for entry in entries:
        entry.module_entries = entries
    return entries


class Session:
    """One accept run over the tree: the index, the kinds, the pins and what changed."""

    def __init__(self, game: Path, force: bool, log):
        self.game, self.force, self.log = game, force, log
        self.index = load_index(game)
        self.registered = registered_kinds()
        self.kinds = {kind.KIND: kind for kind in self.registered} | {RAW.KIND: RAW}
        self.pins = pin_index()
        self.accepted: list = []
        self.context = None
        self.touched: set = set()  # module folders accepted in this run (their text is read from their edits)
        self.pending: dict = {}  # path -> bytes to write, or None to remove; nothing is written before every check passed
        self.palettes = dict(self.index.get("pictures", {}).get("palettes", {}))  # the pictures' colour tables
        self.repack: set = set()  # (module folder, path) of pictures a paint program saved: stored again as the tree's form
        self.dropped: dict = {}  # tree path of a picture (.jxl) or sound (.flac) -> the bytes of the BMP or WAV dropped beside it in its place

    def write(self, path: Path, data: bytes) -> None:
        self.pending[path] = data

    def delete(self, path: Path) -> None:
        self.pending[path] = None

    def commit(self) -> None:
        for path, data in sorted(self.pending.items()):
            if data is None:
                path.unlink(missing_ok=True)
            elif not path.is_file() or path.read_bytes() != data:
                put(path, data, set())
        for path in sorted({path.parent for path in self.pending}, reverse=True):
            if path.is_dir() and path.name == 'edited' and not any(path.iterdir()):
                path.rmdir()

    # --- what a path is -------------------------------------------------------------------------------------------
    def classify(self, paths) -> tuple[dict, list, bool, list]:
        modules = {row["tree"]: row for row in self.index["modules"]}
        plain = {row["tree"]: row for row in self.index["files"]}
        assets = {row["path"]: row for row in self.index["assets"]}
        # A module file kept outside the tree (tree.py OUTSIDE) is also named by the place it is stored at.
        assets |= {row["storedAt"]: row for row in self.index["assets"] if row.get("storedAt", "").startswith("../")}
        fonts = {f"fonts/{name}" for name in self.index["fonts"]["files"]}
        touched, files, font, table_files = {}, [], False, []
        for path in paths:
            name = tree_relative(path, self.game)
            if name.lower().endswith((".bmp", ".wav")) and name not in plain and name not in assets:
                name = self.drop(name, plain, assets)
            if name in plain:
                files.append(plain[name])
            elif name in fonts:
                font = True
            elif name in assets:
                row = assets[name]
                if row["kind"] == "pe":
                    raise AcceptError(f"{name} is code or headers of the original module, not an asset")
                if row["kind"] == "tables":
                    table_files.append(name)
                    continue
                touched.setdefault(row["module"], set()).add(row["path"].removeprefix(row["module"] + "/"))
            elif any(name.startswith(tree + "/") for tree in modules):
                raise AcceptError(f"{name} is not one of its module's files (index.json lists them)")
            else:
                raise AcceptError(f"{name} is not a file of the asset tree's index")
        return touched, files, font, table_files

    def drop(self, name: str, plain: dict, assets: dict) -> str:
        """A BMP dropped in the place of one of the tree's pictures (the same folder and stem as its .jxl): its bytes are
        that picture's new bitmap, stored as its .jxl and recipe when every check passes, and the BMP is then removed.
        A WAV dropped in the place of one of the tree's FLAC sounds (its .flac) is that sound's new .wav in the same
        way. Returns the picture's or sound's tree path."""
        if name.lower().endswith(".wav"):
            sound = sounds_flac.stored_name(name)
            row = plain.get(sound) or assets.get(sound)
            if row is None or (sound in plain and "sound" not in row) or (sound in assets and row["kind"] != "sounds"):
                raise AcceptError(f"{name}: the tree has no sound {PurePosixPath(sound).name} in its place to take it as")
            self.dropped[row.get("path", sound)] = (self.game / name).read_bytes()  # a module file by its module path
            self.delete(self.game / name)
            return sound
        picture = pictures.stored_name(name)
        row = plain.get(picture) or assets.get(picture)
        if row is None or (picture in plain and "picture" not in row) or (picture in assets and row["kind"] in ("pe", "tables")):
            raise AcceptError(f"{name}: the tree has no picture {PurePosixPath(picture).name} in its place to take it as")
        self.dropped[row.get("path", picture)] = (self.game / name).read_bytes()  # a module file by its module path
        self.delete(self.game / name)
        return picture

    # --- the game's code ----------------------------------------------------------------------------------------
    def pinned(self, label: str, checksums: list) -> None:
        places = sorted({place for checksum in checksums for place in runtime_files(self.pins.get(checksum, []))})
        if not places:
            return
        message = (f"{label}: the game's code checks the original bytes here ({', '.join(places[:6])}"
                   f"{' ...' if len(places) > 6 else ''}); the game would refuse the edited file until that code "
                   "follows accepted edits (asset-layout.md, Editing an asset)")
        if not self.force:
            raise AcceptError(message + ". --force accepts it anyway (for a scratch tree).")
        self.log("warning: " + message)

    def previous(self, row: dict, doc: dict | None = None) -> bytes | None:
        """The module (doc: its module.json) or plain file as the records describe it now, made from the tree in memory,
        for comparing an edit with what it replaces; None when the tree no longer makes it: a file edited in place
        replaced the original, while a BMP saved beside its picture leaves the picture there."""
        try:
            data = module_bytes(self.game, row["tree"], doc, self.registered) if doc else sounds_flac.plain(self.game, row)
        except (BuildError, pictures.PictureError, sounds_flac.SoundError):
            return None
        return data if digest(data) == row["sha256"] else None

    def prepare(self, tree: str, entries: list) -> None:
        """Give the kinds' prepare hooks what extract gives them (sound lists, the palette), once per run; the module
        being accepted contributes its edited text."""
        if self.context is None:
            self.context = text_entries(self.game, self.index, self.registered, skip=self.touched)
        context = dict(self.context)
        context[tree] = [entry for entry in entries if entry.type == "TXT" or (entry.type, entry.name) == ("BMP", "PALETTE")]
        everything = [entry for name in sorted(context, key=order_key) for entry in context[name]]
        for kind in self.registered:
            if hasattr(kind, "prepare"):
                kind.prepare(everything)

    # --- pictures -----------------------------------------------------------------------------------------------
    def read(self, tree: str, doc: dict, kind, shared: dict, named: set) -> dict:
        """A kind's files as its converter reads them: a picture as the bitmap it rebuilds, a FLAC sound as its .wav.
        A named picture that no longer rebuilds the recorded bitmap was changed in a paint program: djxl reads it. A
        named .flac that no longer rebuilds the recorded .wav was changed in an audio editor: its samples are the
        sound."""
        files = kind_files(self.game, tree, kind, shared)
        made = pictures.bitmaps(self.game, tree, doc["entries"], files, strict=False)
        try:
            made = sounds_flac.waves(self.game, tree, doc["entries"], made, strict=False)
        except sounds_flac.SoundError as error:
            raise AcceptError(str(error)) from error
        for path, value in made.items():
            if f"{tree}/{path}" in self.dropped:  # a BMP dropped in its place: its bitmap, stored again as the tree's form
                made[path] = self.dropped[f"{tree}/{path}"]
                if made[path] != value:
                    self.repack.add((tree, path))
            elif isinstance(value, pictures.PictureError):
                if path not in named:
                    raise AcceptError(f"{tree}/{path} changed too; name it to accept it")
                row = next(row for row in doc["entries"] if row["file"] == path)
                first = next((old.get("picture") for old in ((doc.get("edited") or {}).get("original") or {}).get("entries", ())
                              if (old["type"], old["name"], old["language"]) == (row["type"], row["name"], row["language"])), None)
                made[path] = self.edited(f"{tree}/{path}", files[path], row["picture"], first)
                self.repack.add((tree, path))
            elif isinstance(value, sounds_flac.SoundError):
                if path not in named:
                    raise AcceptError(f"{tree}/{path} changed too; name it to accept it")
                row = next(row for row in doc["entries"] if row["file"] == path)
                first = next((old.get("sound") for old in ((doc.get("edited") or {}).get("original") or {}).get("entries", ())
                              if (old["type"], old["name"], old["language"]) == (row["type"], row["name"], row["language"])), None)
                made[path] = self.edited_sound(f"{tree}/{path}", files[path], first)
                self.repack.add((tree, path))
        return made

    def edited_sound(self, name: str, flac: bytes, first: dict | None = None) -> bytes:
        """The .wav of a .flac an audio editor saved (first: the record of the original an accepted edit replaced, so
        that the original stream put back makes the original .wav)."""
        try:
            return sounds_flac.edited(flac, first and sounds_flac.expand(first))
        except sounds_flac.SoundError as error:
            raise AcceptError(f"{name}: {error}") from error

    def pack_sounds(self, tree: str, doc: dict, new_files: dict, heard: set) -> dict:
        """Store the .wav files the sounds converter wrote under the names heard as FLAC: new_files gets their .flac
        bytes. Returns {path: the record}. A sound whose .wav did not change keeps its file and its record."""
        current = {row["file"]: row["sound"] for row in doc["entries"] if "sound" in row}
        records, fresh = {}, set()
        for path in sorted(heard):
            if path in current and current[path]["sha256"] == digest(new_files[path]) and (tree, path) not in self.repack:
                records[path] = current[path]
                new_files[path] = read_file(self.game, tree, path, doc.get("shared", {}))
            else:
                fresh.add(path)
        try:
            records.update(sounds_flac.store(new_files, fresh))
        except sounds_flac.SoundError as error:
            raise AcceptError(f"{tree}: {error}") from error
        return records

    def edited(self, name: str, jxl: bytes, record: dict, first: dict | None = None) -> bytes:
        """The bitmap of a picture a paint program saved (first: the record of the original an accepted edit replaced,
        so that the original picture put back makes the original bitmap)."""
        try:
            return pictures.edited(jxl, pictures.expand(record, self.palettes), first and pictures.expand(first, self.palettes))
        except pictures.PictureError as error:
            raise AcceptError(f"{name}: {error}") from error

    def pack(self, tree: str, doc: dict, new_files: dict, held: set) -> dict:
        """Store the bitmaps the converters wrote under the names held as pictures: new_files gets their .jxl bytes.
        Returns {path: the record}. A picture whose bitmap did not change keeps its file and its record."""
        current = {row["file"]: row["picture"] for row in doc["entries"] if "picture" in row}
        records, fresh = {}, set()
        for path in sorted(held):
            if path in current and current[path]["sha256"] == digest(new_files[path]) and (tree, path) not in self.repack:
                records[path] = current[path]
                new_files[path] = read_file(self.game, tree, path, doc.get("shared", {}))
            else:
                fresh.add(path)
        try:
            records.update(pictures.store(new_files, fresh, self.palettes))
        except pictures.PictureError as error:
            raise AcceptError(f"{tree}: {error}") from error
        return records

    # --- a module -----------------------------------------------------------------------------------------------
    def module(self, tree: str, named: set) -> None:
        game = self.game
        doc = json.loads((game / tree / "module.json").read_text(encoding="utf-8"))
        row = next(r for r in self.index["modules"] if r["tree"] == tree)
        shared = doc.get("shared", {})
        entries = module_entries(doc, tree)
        rows = {entry: r for entry, r in zip(entries, doc["entries"])}
        groups: dict = {}
        for entry in entries:
            groups.setdefault(rows[entry]["kind"], []).append(entry)
        named_kinds = {kind for kind, members in groups.items() if any(self.owns(kind, path) for path in named)}
        payloads, changed = {}, {}
        for kind_name, members in groups.items():
            kind = self.kinds[kind_name]
            files = self.read(tree, doc, kind, shared, named)
            try:
                result = kind.from_files(files, members)
            except Exception as error:  # a converter that cannot read an edited file says why
                raise AcceptError(f"{tree}: the {kind_name} converter cannot read its files: {error}") from error
            for entry in members:
                data = result.get(entry)
                if data is None:
                    raise AcceptError(f"{tree}: {entry.file} makes no bytes for resource {entry.key}")
                payloads[entry] = data
                if digest(data) != entry.sha256:
                    if entry.file not in named:
                        raise AcceptError(f"{tree}/{entry.file} changed too; name it to accept it")
                    changed[entry] = data
        original_doc = (doc.get("edited") or {}).get("original")
        original_rows = {(r["type"], r["name"], r["language"]): r for r in (original_doc or doc)["entries"]}
        built_module = self.previous(row, doc) if doc["pe"] is not None and changed else None
        before = {e.key: e.data for e in read_pe(built_module).entries} if built_module else {}
        for entry, data in changed.items():
            problems, notes = check_resource(rows[entry]["kind"], entry.type, data, before.get(entry.key))
            if problems:
                raise AcceptError(f"{tree}/{entry.file}: " + "; ".join(problems))
            for note in notes:
                self.log(f"{tree}/{entry.file}: {note}")
        if changed:
            original = (original_doc or doc)
            self.pinned(f"{tree} ({', '.join(sorted({e.file for e in changed}))})",
                        [original["sha256"], *(original_rows[e.key]["sha256"] for e in changed)])
        # Every named kind is written again by its converter from the new bytes and must read back the same.
        full = [Entry(e.type, e.name, e.language, e.codepage, payloads[e], None, {}, tree, doc["install"],
                      len(payloads[e]), digest(payloads[e]), rva=e.rva) for e in entries]
        for copy in full:
            copy.module_entries = full
        copies = dict(zip(entries, full))
        self.prepare(tree, full)
        new_files: dict = {}
        held: set = set()  # the files that are pictures (bitmaps, packed below)
        heard: set = set()  # the files that are FLAC sounds (.wav files, packed below)
        slots = {r["file"] for r in doc["entries"] if "sound" in r}  # a sound keeps the form its place has
        renames: dict = {}  # entry -> its new file (a converter names it after text the edit changed)
        for kind_name in sorted(named_kinds):
            kind, members = self.kinds[kind_name], groups[kind_name]
            made = kind.to_files([copies[e] for e in members])
            held |= pictures.rename(made, [copies[e] for e in members])
            if kind_name == "sounds":
                heard |= sounds_flac.rename(made, [copies[e] for e in members], slots)
            for entry in members:
                if copies[entry].file != entry.file:
                    if entry.file not in named:  # a name taken from text another edited file changed
                        raise AcceptError(f"{tree}: the {kind_name} converter now names {entry.file} "
                                          f"{copies[entry].file!r}; name that file too")
                    renames[entry] = copies[entry].file
            blank = [Entry(e.type, e.name, e.language, e.codepage, None, copies[e].file,
                           json.loads(json.dumps(copies[e].note)), tree, doc["install"], len(payloads[e]),
                           digest(payloads[e])) for e in members]
            for copy in blank:
                copy.module_entries = blank
            back = kind.from_files(dict(made), blank)
            if any(back.get(copy) != payloads[e] for e, copy in zip(members, blank)):
                raise AcceptError(f"{tree}: the {kind_name} files do not convert back to the same resources")
            new_files.update(made)
        notes = {entry: copies[entry].note for entry in entries if rows[entry]["kind"] in named_kinds}
        records = self.pack(tree, doc, new_files, held)
        sounds = self.pack_sounds(tree, doc, new_files, heard)
        self.write_module(tree, doc, row, entries, rows, payloads, changed, new_files, notes, original_doc, renames,
                          records, sounds)

    @staticmethod
    def owns(kind: str, path: str) -> bool:
        return path.startswith(kind + "/") or path == kind + ".json"

    def write_module(self, tree, doc, row, entries, rows, payloads, changed, new_files, notes, original_doc, renames,
                     records, sounds):
        game = self.game
        if original_doc is None:
            original_doc = {"size": doc["size"], "sha256": doc["sha256"], "pe": doc["pe"],
                            "shared": doc.get("shared", {}), "entries": json.loads(json.dumps(doc["entries"]))}
        original_rows = {(r["type"], r["name"], r["language"]): r for r in original_doc["entries"]}
        reverted = all(digest(payloads[e]) == original_rows[e.key]["sha256"] for e in entries)
        # The files: what the converters wrote (previews too, untracked), and the tree's records of them.
        for path, payload in sorted(new_files.items()):
            self.write(game / place(tree, path, doc.get("shared", {})), payload)
        assets = [r for r in self.index["assets"] if r["module"] == tree]
        recorded = {r["path"].removeprefix(tree + "/"): r for r in assets}
        for entry, new in renames.items():
            old, current = entry.file, recorded.pop(entry.file)
            if new in recorded:
                raise AcceptError(f"{tree}: {new} is already a file of the module")
            first_path = (current.get("edited") or {}).get("originalPath", old)
            current["path"] = f"{tree}/{new}"
            recorded[new] = current
            if new != first_path:
                current.setdefault("edited", {"originalSize": current["size"], "originalSha256": current["sha256"]})
                current["edited"]["originalPath"] = first_path
            elif current.get("edited"):
                current["edited"].pop("originalPath", None)
            rows[entry]["file"] = new
            if old not in new_files and all(rows[e]["file"] != old for e in entries):
                self.delete(game / tree / old)
                stale = old.rsplit(".", 1)[0] + ".preview.png"
                if (game / tree / stale).is_file():
                    self.delete(game / tree / stale)
        for path, payload in sorted(new_files.items()):
            if is_preview(path):
                continue
            current = recorded.get(path)
            if current is None:
                raise AcceptError(f"{tree}: the converter wrote {path}, which the module did not have")
            first = (current.get("edited") or {}).get("originalSha256", current["sha256"])
            first_size = (current.get("edited") or {}).get("originalSize", current["size"])
            current.update(size=len(payload), sha256=digest(payload))
            current.pop("sameAs", None)
            moved = (current.get("edited") or {}).get("originalPath")
            if digest(payload) == first and not moved:
                current.pop("edited", None)
            else:
                current["edited"] = {"originalSize": first_size, "originalSha256": first,
                                     **({"originalPath": moved} if moved else {})}
        for entry in entries:
            if entry in notes:
                rows[entry]["note"] = notes[entry]
                if not notes[entry]:
                    rows[entry].pop("note", None)
            picture = records.get(rows[entry]["file"], rows[entry].pop("picture", None))
            if picture:  # after the note, as extract writes the row
                rows[entry]["picture"] = picture
            kept = rows[entry].pop("sound", None)  # a place that is no longer a .flac loses its recipe
            sound = sounds.get(rows[entry]["file"], kept if rows[entry]["file"].lower().endswith(sounds_flac.SUFFIX) else None)
            if sound:
                rows[entry]["sound"] = sound
        if reverted:
            doc["pe"] = original_doc["pe"]
            doc["entries"] = original_doc["entries"]
            doc.pop("shared", None)
            if original_doc.get("shared"):
                doc["shared"] = original_doc["shared"]
            doc["size"], doc["sha256"] = original_doc["size"], original_doc["sha256"]
            doc.pop("edited", None)
            row.update(size=doc["size"], sha256=doc["sha256"])
            row.pop("edited", None)
            self.drop_edited_parts(tree, doc)
            self.log(f"{tree}: back to its original bytes")
        elif doc["pe"] is None:
            for entry in entries:  # Petz 5.exe is not rebuilt: its resources go into the packets
                rows[entry].update(size=len(payloads[entry]), sha256=digest(payloads[entry]))
            doc["edited"] = {"original": original_doc}
        else:
            shared = doc.get("shared", {})
            parts = {path: read_file(game, tree, path, shared) for path in doc["pe"]["sha256"]}
            data = relayout(doc["pe"], parts, entries, payloads)
            module = read_pe(data)
            got = {entry.key: entry for entry in module.entries}
            if set(got) != {e.key for e in entries} or any(got[e.key].data != payloads[e] for e in entries):
                raise AcceptError(f"{tree}: the module put together again does not hold the edited resources")
            description, new_parts = split(module)
            renamed, keep = {}, {}
            for path, payload in new_parts.items():
                if parts.get(path) == payload:
                    keep[path] = path
                else:
                    renamed[path] = "pe/edited/" + path.removeprefix("pe/")
            description = remap(description, renamed)
            for old, new in renamed.items():
                self.write(game / tree / new, new_parts[old])
            doc["pe"] = description
            doc["shared"] = {path: copy for path, copy in shared.items() if path in keep or path not in parts}
            if not doc["shared"]:
                doc.pop("shared")
            for entry in entries:
                rows[entry].update(rva=got[entry.key].rva, size=len(payloads[entry]), sha256=digest(payloads[entry]))
            doc["size"], doc["sha256"] = len(data), digest(data)
            doc["edited"] = {"original": original_doc}
            row.update(size=doc["size"], sha256=doc["sha256"],
                       edited={"originalSize": original_doc["size"], "originalSha256": original_doc["sha256"]})
            self.drop_edited_parts(tree, doc)
            existing = {r["path"]: r for r in self.index["assets"] if r["module"] == tree}
            for old, new in renamed.items():
                payload = new_parts[old]
                if f"{tree}/{new}" in existing:
                    existing[f"{tree}/{new}"].update(size=len(payload), sha256=digest(payload))
                else:
                    self.index["assets"].append(asset_row(tree, new, "pe", payload, []))
            self.order_assets()
        self.order_assets()
        self.write(game / tree / "module.json", module_json(doc))
        for path, payload in outside_records(tree, doc, self.palettes).items():
            self.write(game / path, payload)
        self.accepted +=[{"file": f"{tree}/{entry.file}", "resource": list(entry.key), "size": len(payloads[entry]),
                           "originalSize": original_rows[entry.key]["size"]} for entry in changed]
        if changed or reverted:
            self.log(f"{tree}: accepted {len(changed)} changed resources" + (" (all original again)" if reverted else ""))

    def drop_edited_parts(self, tree: str, doc: dict) -> None:
        """Remove pe/edited/ files (and their index rows) the module no longer uses."""
        used = set(doc["pe"]["sha256"]) if doc["pe"] else set()
        for asset in [r for r in self.index["assets"] if r["module"] == tree and r["kind"] == "pe"]:
            path = asset["path"].removeprefix(tree + "/")
            if path.startswith("pe/edited/") and path not in used:
                self.delete(self.game / asset["path"])
                self.index["assets"].remove(asset)

    def order_assets(self) -> None:
        position = {row["tree"]: at for at, row in enumerate(self.index["modules"])}
        self.index["assets"].sort(key=lambda r: (position[r["module"]], r["path"].removeprefix(r["module"] + "/").lower()))

    # --- plain files, fonts, tables -------------------------------------------------------------------------------
    def plain(self, row: dict) -> None:
        data, name, repack = (self.game / row["tree"]).read_bytes(), row["tree"], False
        if pictures.restored_rows(row["tree"]) and "pictures" in row:  # the file with its bitmaps put back
            data = pictures.plain(self.game, row)
        if "picture" in row:  # the bitmap the picture rebuilds; djxl reads one a paint program saved
            name = name[:-len(pictures.SUFFIX)] + ".bmp"
            stored = data
            data = self.dropped.get(row["tree"]) or pictures.unpack([(stored, pictures.expand(row["picture"], self.palettes))], strict=False)[0]
            repack = row["tree"] in self.dropped and digest(data) != row["sha256"]  # a dropped BMP: stored as the tree's form
            if isinstance(data, pictures.PictureError):
                data, repack = self.edited(row["tree"], stored, row["picture"], (row.get("edited") or {}).get("originalPicture")), True
        if "sound" in row:  # the .wav the stream rebuilds; the samples of a .flac an audio editor saved
            name = name[:-len(sounds_flac.SUFFIX)] + ".wav"
            stored = data
            try:
                data = self.dropped.get(row["tree"]) or sounds_flac.unpack([(stored, sounds_flac.expand(row["sound"]))], strict=False)[0]
            except sounds_flac.SoundError as error:
                raise AcceptError(f"{row['tree']}: {error}") from error
            repack = row["tree"] in self.dropped and digest(data) != row["sha256"]  # a dropped WAV: stored as the tree's form
            if isinstance(data, sounds_flac.SoundError):
                data, repack = self.edited_sound(row["tree"], stored, (row.get("edited") or {}).get("originalSound")), True
        first_sound = (row.get("edited") or {}).get("originalSound", row.get("sound"))
        first_picture = (row.get("edited") or {}).get("originalPicture", row.get("picture"))
        first = (row.get("edited") or {}).get("originalSha256", row["sha256"])
        first_size = (row.get("edited") or {}).get("originalSize", row["size"])
        if digest(data) == row["sha256"] and not repack:
            self.log(f"{row['tree']}: unchanged")
            return
        problems, notes = check_plain(name, data, self.previous(row))
        if problems:
            raise AcceptError(f"{row['tree']}: " + "; ".join(problems))
        for note in notes:
            self.log(f"{row['tree']}: {note}")
        if digest(data) != first:
            self.pinned(row["tree"], [first])
        if repack and "sound" in row:
            try:
                made = sounds_flac.pack([data])[0]
            except sounds_flac.SoundError as error:
                raise AcceptError(f"{row['tree']}: {error}") from error
            if isinstance(made, sounds_flac.SoundError):
                raise AcceptError(f"{row['tree']}: {made}; the tree holds this sound as FLAC, which takes PCM of 8 or 16 bits "
                                  "and one or two channels")
            row["sound"] = sounds_flac.compact(made[0])
            self.write(self.game / row["tree"], made[1])
        elif repack:
            files = {row["tree"]: data}
            try:
                row["picture"] = pictures.store(files, {row["tree"]}, self.palettes)[row["tree"]]
            except pictures.PictureError as error:
                raise AcceptError(f"{row['tree']}: {error}") from error
            self.write(self.game / row["tree"], files[row["tree"]])
        row.update(size=len(data), sha256=digest(data))
        if digest(data) == first:
            row.pop("edited", None)
        else:
            row["edited"] = {"originalSize": first_size, "originalSha256": first}
            if first_picture:
                row["edited"]["originalPicture"] = first_picture
            if first_sound:
                row["edited"]["originalSound"] = first_sound
        self.accepted.append({"file": row["tree"], "size": len(data), "originalSize": first_size})
        self.log(f"{row['tree']}: accepted")

    def fonts(self) -> None:
        files = {path: (self.game / "fonts" / path).read_bytes() for path in self.index["fonts"]["files"]}
        try:
            made = font_files.join(files)
        except Exception as error:
            raise AcceptError(f"fonts/: the font files do not make the font packets: {error}") from error
        for packet in self.index["fonts"]["packets"]:
            data = made[packet["target"]]
            if digest(data) == packet["sha256"]:
                continue
            first = (packet.get("edited") or {}).get("originalSha256", packet["sha256"])
            first_size = (packet.get("edited") or {}).get("originalSize", packet["size"])
            if digest(data) != first:
                self.pinned(f"fonts/ ({packet['target']})", [first])
            packet.update(size=len(data), sha256=digest(data))
            if digest(data) == first:
                packet.pop("edited", None)
            else:
                packet["edited"] = {"originalSize": first_size, "originalSha256": first}
            self.accepted.append({"file": f"fonts/ -> {packet['target']}", "size": len(data), "originalSize": first_size})
            self.log(f"fonts/: accepted {packet['target']}")

    def tables(self, names: list) -> None:
        doc_path = self.game / "program" / "module.json"
        doc = json.loads(doc_path.read_text(encoding="utf-8"))
        for name in names:
            path = name.removeprefix("program/")
            table = next(r for r in doc["tables"] if r["file"] == path)
            try:
                data = tables.CODECS[path]((self.game / name).read_bytes())
            except Exception as error:
                raise AcceptError(f"{name}: the table converter cannot read it: {error}") from error
            if digest(data) == table["sha256"]:
                continue
            first = (table.get("edited") or {}).get("originalSha256", table["sha256"])
            first_size = (table.get("edited") or {}).get("originalSize", table["size"])
            if len(data) != first_size:
                raise AcceptError(f"{name}: the table is read at a fixed place in Petz 5.exe; it must keep {first_size} bytes")
            self.pinned(name, [first])
            table.update(size=len(data), sha256=digest(data))
            if digest(data) == first:
                table.pop("edited", None)
            else:
                table["edited"] = {"originalSize": first_size, "originalSha256": first}
            self.accepted.append({"file": name, "size": len(data), "originalSize": first_size})
        self.write(doc_path, module_json(doc))


def remap(description: dict, renamed: dict) -> dict:
    """A pe description with part paths renamed (path -> new path)."""
    text = json.dumps(description)
    result = json.loads(text)
    result["headers"] = renamed.get(result["headers"], result["headers"])
    for row in result["sections"]:
        if "file" in row:
            row["file"] = renamed.get(row["file"], row["file"])
    for gap in result.get("gaps", []):
        if "file" in gap:
            gap["file"] = renamed.get(gap["file"], gap["file"])
    for key in ("debug", "overlay"):
        if key in result:
            result[key]["file"] = renamed.get(result[key]["file"], result[key]["file"])
    result["sha256"] = {renamed.get(path, path): checksum for path, checksum in result["sha256"].items()}
    return result


def accept(paths, game: Path = GAME_ROOT, *, force: bool = False, log=print) -> list:
    """Accept edited tree files (see the module docstring); returns what was accepted."""
    game = Path(game).resolve()
    session = Session(game, force, log)
    touched, files, font, table_files = session.classify(paths)
    session.touched = set(touched)
    before = {name: (game / name).read_bytes() for name in ("index.json", "index.md", "README.md")}
    for tree, named in sorted(touched.items(), key=lambda item: order_key(item[0])):
        session.module(tree, named)
    for row in files:
        session.plain(row)
    if font:
        session.fonts()
    if table_files:
        session.tables(table_files)
    mark_same(session.index)
    if session.palettes:
        session.index["pictures"] = {"format": pictures.FORMAT, "palettes": dict(sorted(session.palettes.items()))}
    made = write_index(session.index, session.registered)
    for name, payload in made.items():
        if before.get(name) != payload:
            session.write(game / name, payload)
    session.commit()
    return session.accepted


def edits(game: Path = GAME_ROOT) -> list:
    """The accepted edits the tree records: [{"path", "size", "originalSize"}] (modules, files, font packets, tables)."""
    index = load_index(Path(game))
    found = []
    for row in index["modules"] + index["files"]:
        if row.get("edited"):
            found.append({"path": row["tree"], "size": row["size"], "originalSize": row["edited"]["originalSize"]})
    for row in index["assets"]:
        if row.get("edited"):
            found.append({"path": row["path"], "size": row["size"], "originalSize": row["edited"]["originalSize"]})
    for row in index["fonts"]["packets"]:
        if row.get("edited"):
            found.append({"path": "fonts/ -> " + row["target"], "size": row["size"],
                          "originalSize": row["edited"]["originalSize"]})
    program = json.loads((Path(game) / "program" / "module.json").read_text(encoding="utf-8"))
    for row in program.get("tables", []):
        if row.get("edited"):
            found.append({"path": "program/" + row["file"], "size": row["size"],
                          "originalSize": row["edited"]["originalSize"]})
    return found


def overlay(game: Path) -> dict | None:
    """What the build writes as accepted-edits.json beside the files it makes, when the tree records accepted edits:
    for each edited container (by its path under Resource/, as the game's inventories name it), file, program
    resource, font packet and table, the original size and SHA-256 next to the edited ones; for containers also every
    resource whose place, size or bytes differ (file offsets, as the inventories give them). This is what the game's
    code would read to follow accepted edits instead of refusing them (formats/asset-layout.md, Editing an asset)."""
    from tools.petz.assets.pe import _section_from_headers
    game = Path(game)
    index = load_index(game)
    result = {"format": "petz-accepted-edits-v1", "containers": {}, "files": {}, "program": [], "fonts": {}, "tables": {}}

    def label(value) -> str:
        return str(value)

    for row in index["modules"]:
        doc = json.loads((game / row["tree"] / "module.json").read_text(encoding="utf-8"))
        original = (doc.get("edited") or {}).get("original")
        if not original:
            continue
        before = {(r["type"], r["name"], r["language"]): r for r in original["entries"]}
        if doc["pe"] is None:
            for entry in doc["entries"]:
                old = before[(entry["type"], entry["name"], entry["language"])]
                if old["sha256"] != entry["sha256"]:
                    result["program"].append({"type": label(entry["type"]), "name": label(entry["name"]),
                                              "language": label(entry["language"]),
                                              "original": {"size": old["size"], "sha256": old["sha256"]},
                                              "size": entry["size"], "sha256": entry["sha256"]})
            continue
        module = read_pe(module_bytes(game, row["tree"], doc, registered_kinds()))
        offsets = {}
        for entry in module.entries:
            section = module.sections[module.resource_section]
            offsets[entry.key] = section.offset + entry.rva - section.rva
        headers = read_file(game, row["tree"], original["pe"]["headers"], original.get("shared", {}))
        index_of = next(i for i, s in enumerate(original["pe"]["sections"]) if s.get("resources"))
        section = _section_from_headers(headers, index_of)
        resources = []
        for entry in doc["entries"]:
            key = (entry["type"], entry["name"], entry["language"])
            old = before[key]
            then = {"offset": section.offset + old["rva"] - section.rva, "size": old["size"], "sha256": old["sha256"]}
            now = {"offset": offsets[key], "size": entry["size"], "sha256": entry["sha256"]}
            if then != now:
                resources.append({"type": label(key[0]), "name": label(key[1]), "language": label(key[2]),
                                  "original": then, **now})
        result["containers"][doc["install"].removeprefix("Resource/")] = {
            "original": {"size": original["size"], "sha256": original["sha256"]},
            "size": doc["size"], "sha256": doc["sha256"], "resources": resources}
    for row in index["files"]:
        if row.get("edited") and row.get("install"):
            result["files"][row["install"]] = {"original": {"size": row["edited"]["originalSize"],
                                                            "sha256": row["edited"]["originalSha256"]},
                                               "size": row["size"], "sha256": row["sha256"]}
    for row in index["fonts"]["packets"]:
        if row.get("edited"):
            result["fonts"][row["target"]] = {"original": {"size": row["edited"]["originalSize"],
                                                           "sha256": row["edited"]["originalSha256"]},
                                              "size": row["size"], "sha256": row["sha256"]}
    program = json.loads((game / "program" / "module.json").read_text(encoding="utf-8"))
    for row in program.get("tables", []):
        if row.get("edited"):
            result["tables"][row["file"]] = {"original": {"size": row["edited"]["originalSize"],
                                                          "sha256": row["edited"]["originalSha256"]},
                                             "size": row["size"], "sha256": row["sha256"]}
    return result if any(result[key] for key in ("containers", "files", "program", "fonts", "tables")) else None
