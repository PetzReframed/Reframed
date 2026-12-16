"""The Oddballz installer disk and the downloadable eggs -> resources/oddballz/: module folders, plain files, index,
README.

The disk folder and the folder of downloadable eggs (.esp cabinets) are only read. Every file they hold is either
placed in the tree (tools/oddballz/assets/tree.py) or listed in the index as not imported, with its size, SHA-256 and
the reason. Written in place: unchanged files are left alone and files the previous index listed that the tree no
longer has are removed.
"""

from __future__ import annotations

import base64
from hashlib import sha256
import json
from pathlib import Path
import struct

from server.oddballz import tables
from server.oddballz.disk import Disk, Installed
from server.oddballz.downloads import ENVIRONMENT as DOWNLOADS, INFO, Downloads, info
from server.oddballz.help import HELP_PICTURES, HELP_SHA256, HELP_TREE, convert_oddballz_help
from tools.petz.assets import pictures
from tools.petz.assets.extract import asset_row, convert, module_json, put
from tools.oddballz.assets import module as ne_module
from tools.oddballz.assets.kinds import KINDS, RAW
from tools.oddballz.assets.tree import TOP, TREE_ROOT, order_key, place, place_download

MODULE_FORMAT, INDEX_FORMAT = "oddballz-module-v1", "oddballz-index-v1"

README = """# Oddballz assets

This directory holds the pictures, sounds, text and data the port uses from PF.Magic's Oddballz (1996), including its downloadable eggs. From the repository root, rebuild the game files and check them against the originals with these commands.

```sh
python -m tools.oddballz.assets build
python -m tools.oddballz.assets verify
```

The build writes to `build/resources/oddballz/`, which Git ignores. See the [Oddballz documentation](../../docs/oddballz/README.md) for details about the original game and the port.

## Where to find an asset

| Folder | Contents |
| --- | --- |
| `program/` | Dialogs, menu, strings, cursors, icons, bitmaps, palettes and state names from the main program, `ODDBALLZ.WAD` |
| `loader/` | Resources from the program loader, `ODDBALLZ.EXE` |
| `startup/starter/`, `startup/retail/` | Startup dialogs from `ODDZITRO.DLL` and `ODDZITRX.DLL` |
| `common/base/`, `common/retail/` | Art, animations, scripts and text shared by all creatures, from `ODDZREZ.DLL` and `ODDZREZX.DLL` |
| `sounds/base/`, `sounds/retail/` | Sound libraries from `ODDZSND.DLL` and `ODDZSNDX.DLL` |
| `eggs/<NAME>/odd/`, `eggs/<NAME>/odx/` | Each creature's egg (`.ODD`) and extension (`.ODX`). Seven eggs came on the disk and six were available as downloads. |
| `eggs/<NAME>/espinfo.inf` | The original package line for a downloadable egg |
| `playpens/`, `textures/`, `songs/`, `help/`, `text/` | Playpen backgrounds, textures, songs, the help file and the original README. Help illustrations are in `help/pictures/`. |

## Modules and indexes

Each `module.json` describes one original module and groups its resources by type. The original modules pad resources to 512-byte boundaries. Extracted files contain the resource bytes, and the manifest records the padded length. For a resource library, `ne/` holds the headers and small code and data segments needed to reconstruct the library. The `program/` and `loader/` folders contain only extracted resources. The build omits both executables because the project excludes their program code.

The [asset index](index.md) lists files from the disk, the downloadable egg cabinets and the extra Playpen backgrounds from the re-release when included. The [JSON index](index.json) records each file's location, size and SHA-256, or the reason extraction skipped it. It also records the size and SHA-256 of each original `.esp` cabinet. The build reconstructs the files inside each cabinet. Under `creatures`, the index records the code, name, tray and slot from each egg's TAG and whether the egg came from the disk (`retail`) or a download.

Bitmaps use lossless JPEG XL (`.jxl`). The build reads the image and its `picture` record to reconstruct the Windows bitmap byte for byte, then checks the recorded SHA-256. Module resources keep this record in `module.json`. Standalone files keep it in `index.json`.

To recreate this tree from the disk and downloadable eggs, run the following command with the paths to both source folders.

```sh
python -m tools.oddballz.assets extract --disk-dir "<disk folder>" --esp-dir "<folder of .esp files>"
```
"""


class ExtractError(ValueError):
    """The disk does not convert to a tree that rebuilds it."""


#Only this verified retail WAD has the recovered1120 default-table layout.
#Other program versions remain resource-only, without guessed native data.
_BRAIN_WAD_SHA256 = '2f189e93ef49aafb9b03448cac9c067cb13686652ec998037397890dc5b79f1c'


def digest(data: bytes) -> str:
    return sha256(data).hexdigest()


def quirk(data: bytes) -> str | None:
    """What is odd about a plain file's own header, when its size field disagrees with the file (kept as it is)."""
    if data[:2] == b"BM" and len(data) >= 6 and struct.unpack_from("<I", data, 2)[0] != len(data):
        return f"the bitmap header gives the file's size as {struct.unpack_from('<I', data, 2)[0]} bytes"
    if data[:4] == b"RIFF" and len(data) >= 8 and 8 + struct.unpack_from("<I", data, 4)[0] != len(data):
        return f"the RIFF header gives the file's size as {8 + struct.unpack_from('<I', data, 4)[0]} bytes"
    return None


def entry_row(entry, kind) -> dict:
    """A resource's line in module.json."""
    row = {"type": entry.type, "name": entry.name, "ids": entry.ids, "flags": f"0x{entry.flags:04X}",
           "offset": entry.rva, "padded": entry.size + len(entry.tail), "size": entry.size, "sha256": entry.sha256,
           "kind": kind.KIND, "file": entry.file}
    if any(entry.tail):  # padding that is not zeros (the startup libraries' holds stray bytes)
        row["tail"] = entry.tail.hex()
    if entry.note:
        row["note"] = entry.note
    if entry.picture:
        row["picture"] = entry.picture
    return row


RERELEASE_PLAYPENS = ("BIOLAB", "BULLSEYE", "DARKRAIN", "DOTS", "FLOWER", "LAVALAMP", "LIGHTS", "NIGHTSKY", "SQUARES")


def rerelease_playpens(folder: Path):
    """The extra backgrounds are loose bitmaps, separate from the installer archives."""
    for stem in RERELEASE_PLAYPENS:
        name = stem + ".BMP"
        path = folder / name
        if not path.is_file():
            raise ExtractError(f"Missing re-release playpen background {name}")
        yield f"playpens/{name}", {"rerelease": name}, Installed(None, f"art/playpenz/{name}", path.read_bytes())


def indexed_files(out: Path) -> tuple[set, list, bool]:
    """Files previously written, egg cabinets used and whether the tree includes the extra backgrounds."""
    if not (out / "index.json").is_file():
        return set(), [], False
    index = json.loads((out / "index.json").read_text(encoding="utf-8"))
    names = {"README.md", "index.json", "index.md"}
    names |= {f"{row['tree']}/module.json" for row in index["modules"]}
    names |= {row["path"] for row in index["assets"]} | {row["tree"] for row in index["files"]}
    names |= {item["file"] for row in index["files"] for item in row.get("pictures", ())}
    return ({out / name for name in names if name.split("/", 1)[0] in TOP},
            [row["name"] for row in index.get("downloads", [])],
            any("rerelease" in row["source"] for row in index["files"]))


def write_index(index: dict) -> dict:
    """{file name: bytes} of index.json, index.md and README.md."""
    sections = []
    for key, value in index.items():
        if key == "pictures":  # one colour table per line
            rows = ",\n".join(f"      {json.dumps(name)}: {json.dumps(table)}" for name, table in value["palettes"].items())
            sections.append(f'  "pictures": {{\n    "format": {json.dumps(value["format"])},\n    "palettes": {{\n{rows}\n    }}\n  }}')
        elif isinstance(value, list):
            rows = ",\n".join("    " + json.dumps(row, ensure_ascii=False) for row in value)
            sections.append(f"  {json.dumps(key)}: [\n{rows}\n  ]")
        else:
            sections.append(f"  {json.dumps(key)}: {json.dumps(value, ensure_ascii=False)}")
    result = {"index.json": ("{\n" + ",\n".join(sections) + "\n}\n").encode("utf-8")}

    def source(row: dict) -> str:
        where = row["source"]
        if "rerelease" in where:
            return f"`{where['rerelease']}` in the re-release"
        packed = where.get("archive") or where.get("cabinet")
        return f"`{where['path']}` in `{packed}`" if packed else f"`{where['disk']}` on the disk"

    lines = ["# Oddballz asset index", "",
             "Written by `python -m tools.oddballz.assets extract`. Paths are relative to `resources/oddballz/`.", "",
             "## Creatures", "", "| Code | Name | Tray | Slot | Came | Folder |", "| --- | --- | ---: | ---: | --- | --- |"]
    lines += [f"| {row['code']} | {row['name']} | {row['tray']} | {row['slot']} | "
              f"{'on the disk' if row['origin'] == 'retail' else 'as a download, `' + row['cabinet'] + '`'} | `{row['egg']}/` |"
              for row in index["creatures"]]
    lines += ["", "## Downloadable eggs", "",
              "Each is a cabinet (`.esp`). Its files are imported and rebuilt byte for byte; the cabinet itself is not "
              "rebuilt (its compressed stream depends on the program that made it), so only its size and SHA-256 are kept.",
              "", "| Cabinet | Bytes | SHA-256 | Files | Title |", "| --- | ---: | --- | ---: | --- |"]
    lines += [f"| `{row['name']}` | {row['size']} | `{row['sha256']}` | {row['files']} | {row['info']['title']} |"
              for row in index["downloads"]]
    lines += ["", "## Modules", "", "| Folder | Original file | Kept as | Bytes |", "| --- | --- | --- | ---: |"]
    lines += [f"| `{row['tree']}/` | {source(row)} | {'resources only' if row['rebuild'] == 'resources' else 'whole module'} "
              f"| {row['size']} |" for row in index["modules"]]
    lines += ["", "## Plain files", "", "| File | Original file | Bytes |", "| --- | --- | ---: |"]
    lines += [f"| `{row['tree']}` | {source(row)} | {row['size']} |" for row in index["files"]]
    lines += ["", "## Not imported", "", "| Original file | Bytes | SHA-256 | Reason |", "| --- | ---: | --- | --- |"]
    lines += [f"| {source(row)} | {row['size']} | `{row['sha256']}` | {row['reason']} |" for row in index["notImported"]]
    lines += ["", "## Module files", "", "| File | Kind | Resource | Bytes |", "| --- | --- | --- | ---: |"]
    for row in index["assets"]:
        resources = ", ".join("/".join(str(part) for part in key[:2]) for key in row.get("resources", []))
        same = f" (same bytes as `{row['sameAs']}`)" if "sameAs" in row else ""
        lines.append(f"| `{row['path']}`{same} | {row['kind']} | {resources} | {row['size']} |")
    result["index.md"] = ("\n".join(lines) + "\n").encode("utf-8")
    rows = [kind.README for kind in (*KINDS, RAW) if getattr(kind, "README", None)]
    text = README
    if rows:
        text += "\n## File formats\n\n| Files | Contents |\n| --- | --- |\n" + "\n".join(rows) + "\n"
    result["README.md"] = text.encode("utf-8")
    return result


def help_pictures(data: bytes, table: dict) -> tuple[list, dict]:
    """The retail help file's pictures as the tree keeps them, as Petz 5's tree keeps Petz5.hlp's: each picture of the
    converted help (server/oddballz/help.py) as help/pictures/<name>.jxl, recorded in the help file's row of index.json
    under "pictures" ({name, file, size, sha256, picture}); the bundle sends the Help viewer these
    (tools/oddballz/assets/bundle.py), never the bitmaps. Returns (those records, {tree path: .jxl bytes}); new colour
    tables are added to table."""
    bitmaps = [(item["name"], base64.b64decode(item["data"], validate=True)) for item in convert_oddballz_help(data)["bitmaps"]]
    files = {f"{HELP_PICTURES}/{name}{pictures.SUFFIX}": bitmap for name, bitmap in bitmaps}
    records = pictures.store(files, set(files), table)
    return [{"name": name, "file": path, "size": len(bitmap), "sha256": digest(bitmap), "picture": records[path]}
            for (name, bitmap), path in zip(bitmaps, files)], files


def store_help_pictures(out: Path = TREE_ROOT, log=print) -> int:
    """python -m tools.oddballz.assets pictures: the pictures of the retail help file (help_pictures) for a tree that
    was extracted before they were kept, without reading the disk again. Returns how many it stored: none when the
    tree has them already or holds no retail help file."""
    out = Path(out).resolve()
    index = json.loads((out / "index.json").read_text(encoding="utf-8"))
    row = next((row for row in index["files"] if row["tree"] == HELP_TREE and row["sha256"] == HELP_SHA256), None)
    if row is None or row.get("pictures"):
        log("Nothing to store: the tree holds no retail help file, or its pictures already")
        return 0
    pictures.encoder()  # bitmaps are stored with libjxl's tools: refused before anything is written without them
    table, written = dict(index.get("pictures", {}).get("palettes", {})), set()
    row["pictures"], files = help_pictures((out / HELP_TREE).read_bytes(), table)
    for path, jxl in files.items():
        put(out / path, jxl, written)
    index["pictures"] = {"format": pictures.FORMAT, "palettes": dict(sorted(table.items()))}
    for name, payload in write_index(index).items():
        put(out / name, payload, written)
    log(f"Stored {len(files)} pictures of the help file in {out / HELP_PICTURES}")
    return len(files)


def creatures(modules: list, read: list) -> list:
    """The catalogue: every egg (an eggs/<NAME>/odd module) with its TAG's code, name, tray and slot, and where it came
    from ("retail": the disk; "download": a cabinet, named), in shelf order."""
    found = []
    for (tree, _, source, _), module in zip(modules, read):
        if tree.startswith("eggs/") and tree.endswith("/odd"):
            tags = [entry for entry in module.entries if entry.type == "TAG"]
            if len(tags) != 1:
                raise ExtractError(f"{tree}: an egg has one TAG, this one has {len(tags)}")
            try:
                row = {"code": tags[0].name, **tables.tag(tags[0].data)}
            except tables.TableError as error:
                raise ExtractError(f"{tree}: {error}") from error
            row |= {"origin": "download", "cabinet": source["cabinet"]} if "cabinet" in source else {"origin": "retail"}
            found.append(row | {"egg": tree[:-len("/odd")]})
    return sorted(found, key=lambda row: (row["tray"], row["slot"], row["code"]))


def extract(disk_dir: Path, out: Path = TREE_ROOT, log=print, esp_dir: Path | None = None,
            playpens_dir: Path | None = None) -> dict:
    pictures.encoder()  # bitmaps are stored with libjxl's tools: refused before anything is written without them
    disk, out = Disk(Path(disk_dir)), Path(out).resolve()
    downloads = None if esp_dir is None else Downloads(Path(esp_dir))
    previous, cabinets, extra_playpens = indexed_files(out)
    if extra_playpens and playpens_dir is None:
        raise ExtractError("Name the re-release backgrounds with --playpens-dir or this import would remove them")
    if downloads is None and cabinets:
        raise ExtractError(f"{out} holds the downloadable eggs of {', '.join(cabinets)}: name their folder with --esp-dir "
                           f"or {DOWNLOADS}, or this import would remove them")
    modules, plain, skipped = [], [], []
    for item in disk.installed():
        placed = place(item.archive, item.path)
        source = {"archive": item.archive, "path": item.path} if item.archive else {"disk": item.path}
        if placed[0] == "skip":
            skipped.append({"source": source, "size": len(item.data), "sha256": digest(item.data), "reason": placed[1]})
        elif placed[0] == "module":
            modules.append((placed[1], placed[2], source, item))
        else:
            plain.append((placed[1], source, item))
    for package in downloads.packages if downloads else ():
        for path, placed in place_download(list(package.files)).items():
            source, item = {"cabinet": package.name, "path": path}, Installed(None, placed[-1], package.files[path])
            if placed[0] == "module":
                modules.append((placed[1], placed[2], source, item))
            else:
                plain.append((placed[1], source, item))
    if playpens_dir is not None:
        plain.extend(rerelease_playpens(playpens_dir))
    modules.sort(key=lambda row: order_key(row[0]))
    plain.sort(key=lambda row: order_key(row[0]))
    trees = [row[0].lower() for row in modules + plain]
    installs = [row[-1].path.upper() for row in modules + plain]
    if len(set(trees)) != len(trees) or len(set(installs)) != len(installs):
        raise ExtractError("two files of the disk or the downloadable eggs have the same place in the tree or the same "
                           "installed path")
    read = [ne_module.read(tree, item.path, item.data) for tree, _, _, item in modules]
    everything = [entry for module in read for entry in module.entries]
    for kind in KINDS:
        if hasattr(kind, "prepare"):
            kind.prepare(everything)
    written, palettes, stored = set(), {}, {}
    packages = []
    for package in downloads.packages if downloads else ():
        data, files = downloads.files[package.name], package.files
        try:
            about = info(next(blob for path, blob in files.items() if path.lower() == INFO))
        except ValueError as error:
            raise ExtractError(f"{package.name}: {error}") from error
        # "contents": the cabinet's files are rebuilt byte for byte; the cabinet is not (its MSZIP stream depends on
        # the compressor that made it), so the index keeps its size and SHA-256.
        packages.append({"name": package.name, "size": len(data), "sha256": digest(data), "rebuild": "contents",
                         "files": len(files), "unpacked": sum(len(blob) for blob in files.values()), "info": about})
    index = {"format": INDEX_FORMAT,
             "disk": [{"name": name, "size": len(data), "sha256": digest(data)} for name, data in disk.files.items()],
             "archives": [{"name": packed.name, "volumes": list(packed.volumes), "files": len(packed.archive.members),
                           "unpacked": sum(member.size for member in packed.archive.members)} for packed in disk.archives],
             "downloads": packages, "modules": [], "files": [], "assets": [], "notImported": skipped,
             "creatures": creatures(modules, read)}

    def same(path: str, payload: bytes) -> str | None:
        first = stored.setdefault(digest(payload), path)
        return None if first == path else first

    for (tree, rebuild, source, item), module in zip(modules, read):
        files, owner, groups, held = convert(module, KINDS)
        records = pictures.store(files, held, palettes)
        for entry in module.entries:
            entry.picture = records.get(entry.file)
        doc = {"format": MODULE_FORMAT, "install": item.path, "source": source, "rebuild": rebuild,
               "size": len(item.data), "sha256": digest(item.data), "ne": None}
        if tree == 'program' and item.path == 'ODDBALLZ.WAD' and doc['sha256'] == _BRAIN_WAD_SHA256:
            segment = module.segments[59] if len(module.segments) >= 60 else None
            start, size, path = ne_module.BRAIN_OFFSET, ne_module.BRAIN_SIZE, ne_module.BRAIN_FILE
            if segment is None or not segment.is_data or not segment.offset or segment.size < start + size:
                raise ExtractError('The recognized native brain data segment is missing or truncated.')
            offset = segment.offset + start
            payload = module.data[offset:offset + size]
            files[path] = payload; groups[path] = 'native'
            doc['nativeData'] = {'brain': {'file': path, 'size': size, 'sha256': digest(payload),
                'source': {'segment': 60, 'selector': 0x11d8, 'offset': start, 'fileOffset': offset},
                'tables': ne_module.BRAIN_TABLES}}
        if rebuild == "module":
            doc["ne"], parts = ne_module.split(module)
            padded = [(entry.rva, entry.data + entry.tail) for entry in module.entries]
            if ne_module.join(len(item.data), doc["ne"], parts, padded) != item.data:
                raise ExtractError(f"{item.path} does not come back from its parts and resources")
            files.update(parts)
            groups.update({path: "ne" for path in parts})
        doc["entries"] = [entry_row(entry, owner[entry]) for entry in module.entries]
        held_by: dict = {}
        for entry in module.entries:
            held_by.setdefault(entry.file, []).append(entry)
        for path in sorted(files, key=str.lower):
            if path.lower().endswith(".bmp"):
                raise ExtractError(f"{tree}/{path}: a bitmap the tree cannot store as a picture")
            put(out / tree / path, files[path], written)
            index["assets"].append(asset_row(tree, path, groups[path], files[path], held_by.get(path, []),
                                             same(f"{tree}/{path}", files[path])))
        put(out / tree / "module.json", module_json(doc), written)
        index["modules"].append({"tree": tree, "install": item.path, "source": source, "rebuild": rebuild,
                                 "size": len(item.data), "sha256": digest(item.data)})
    for tree, source, item in plain:
        payload, row = item.data, {"tree": tree, "install": item.path, "source": source, "size": len(item.data),
                                   "sha256": digest(item.data)}
        if tree.lower().endswith(".bmp"):  # a bitmap is stored as JPEG XL
            if not pictures.packs(item.data):
                raise ExtractError(f"{item.path}: a bitmap the tree cannot store as a picture")
            row["tree"] = tree = pictures.stored_name(tree)
            files = {tree: item.data}
            row["picture"] = pictures.store(files, {tree}, palettes)[tree]
            payload = files[tree]
        if quirk(item.data):
            row["quirk"] = quirk(item.data)
        if tree == HELP_TREE and row["sha256"] == HELP_SHA256:
            row["pictures"], files = help_pictures(item.data, palettes)
            for path, jxl in files.items():
                put(out / path, jxl, written)
        first = same(tree, payload)
        if first:
            row["sameAs"] = first
        put(out / tree, payload, written)
        index["files"].append(row)
    index["pictures"] = {"format": pictures.FORMAT, "palettes": dict(sorted(palettes.items()))}
    for name, payload in write_index(index).items():
        put(out / name, payload, written)
    stale = {path for path in previous if path not in written}
    for path in sorted(stale):
        if path.is_file():
            path.unlink()
    for path in sorted({parent for path in stale for parent in path.parents if out in parent.parents}, reverse=True):
        if path.is_dir() and not any(path.iterdir()):
            path.rmdir()
    log(f"Extracted {len(index['modules'])} modules, {len(index['files'])} plain files and {len(index['assets'])} "
        f"module files into {out}, {len(packages)} downloadable eggs among them; {len(skipped)} files of the disk are "
        "not imported (listed in index.json)")
    return index
