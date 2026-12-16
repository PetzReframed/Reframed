"""resources/oddballz/ -> the original files, byte for byte, and the check that it does.

rebuild() makes every imported file from the tree alone: a module from its ne/ parts and its resources (each read
back by the kind that wrote it and padded to its recorded length), a plain file as the tree holds it, a picture as
the bitmap its .jxl rebuilds. Each must have the size and SHA-256 its record gives. The two programs (program/,
loader/) are not rebuilt: their resources are read back and checked, their code is not in the tree. Nor are the
downloadable eggs' cabinets: their files are.
build() writes the files; verify() only checks, and with the disk and the cabinets compares every byte with them.
"""

from __future__ import annotations

from hashlib import sha256
import json
from pathlib import Path

from server.oddballz.disk import Disk
from server.oddballz.downloads import Downloads
from tools.petz.assets import pictures
from tools.petz.assets.build import write
from tools.petz.assets.kinds import Entry
from tools.oddballz.assets import module as ne_module
from tools.oddballz.assets.extract import INDEX_FORMAT, MODULE_FORMAT
from tools.oddballz.assets.kinds import BY_NAME
from tools.oddballz.assets.tree import BUILD_ROOT, TREE_ROOT, place


class BuildError(ValueError):
    """The tree does not make the bytes its records promise."""


def digest(data: bytes) -> str:
    return sha256(data).hexdigest()


def read_index(tree: Path) -> dict:
    index = json.loads((Path(tree) / "index.json").read_text(encoding="utf-8"))
    if index.get("format") != INDEX_FORMAT:
        raise BuildError(f"{tree} is not an Oddballz asset tree ({INDEX_FORMAT})")
    return index


def resources(tree: Path, folder: str, doc: dict) -> list:
    """[(offset, padded resource bytes)] of a module folder in table order, each resource read back by the kind that
    wrote its file and checked against the size and SHA-256 of its record."""
    entries = [Entry(row["type"], row["name"], 0, 0, None, row["file"], row.get("note", {}), folder, doc["install"],
                     row["size"], row["sha256"], rva=row["offset"]) for row in doc["entries"]]
    groups: dict = {}
    for entry, row in zip(entries, doc["entries"]):
        entry.module_entries = entries
        if row["kind"] not in BY_NAME:
            raise BuildError(f"{folder}: {entry.key} was written by kind {row['kind']!r}, which is not registered")
        groups.setdefault(BY_NAME[row["kind"]], []).append(entry)
    payloads = {}
    for kind, members in groups.items():
        names = {entry.file for entry in members} | {entry.note["frames"] for entry in members if "frames" in entry.note}
        files = {name: (tree / folder / name).read_bytes() for name in sorted(names)}
        files = pictures.bitmaps(tree, folder, doc["entries"], files)  # a .jxl as the bitmap it rebuilds, checked
        result = kind.from_files(files, members)
        for entry in members:
            data = result.get(entry)
            if data is None or len(data) != entry.size or digest(data) != entry.sha256:
                raise BuildError(f"{folder}: {entry.key} from {entry.file!r} differs from the recorded resource")
            payloads[entry] = data
    padded = [(row["offset"], payloads[entry] + bytes.fromhex(row.get("tail", "00" * (row["padded"] - row["size"]))))
              for entry, row in zip(entries, doc["entries"])]
    if any(len(blob) != row["padded"] for (_, blob), row in zip(padded, doc["entries"])):
        raise BuildError(f"{folder}: a resource's padding does not fill its recorded length")
    return padded


def module_bytes(tree: Path, row: dict, *, indexed_assets: list | None = None) -> tuple[bytes | None, list]:
    """(the module rebuilt, or None for a program whose code the tree does not keep; its padded resources)."""
    #Direct calls read the real index too; omitting context cannot bypass the
    #packet declaration check. rebuild supplies its already-read asset list.
    if indexed_assets is None:
        indexed_assets = read_index(tree).get('assets', [])
    doc = json.loads((tree / row["tree"] / "module.json").read_text(encoding="utf-8"))
    if (doc.get("format"), doc["install"], doc["sha256"]) != (MODULE_FORMAT, row["install"], row["sha256"]):
        raise BuildError(f"{row['tree']}: module.json and index.json disagree")
    try:
        ne_module.brain_packet(doc, row, lambda path: (tree / row['tree'] / path).read_bytes(),
                               indexed_assets if row['tree'] == 'program' else [])
    except ne_module.ModuleError as error:
        raise BuildError(str(error)) from error
    padded = resources(tree, row["tree"], doc)
    if doc["ne"] is None:
        return None, padded
    parts = {}
    for part in doc["ne"]:
        parts[part["file"]] = (tree / row["tree"] / part["file"]).read_bytes()
        if len(parts[part["file"]]) != part["size"] or digest(parts[part["file"]]) != part["sha256"]:
            raise BuildError(f"{row['tree']}/{part['file']} differs from its recorded part")
    try:
        data = ne_module.join(doc["size"], doc["ne"], parts, padded)
    except ne_module.ModuleError as error:
        raise BuildError(f"{row['tree']}: {error}") from error
    if len(data) != doc["size"] or digest(data) != doc["sha256"]:
        raise BuildError(f"{row['tree']} does not rebuild {doc['install']} exactly")
    return data, padded


def rebuild(tree: Path = TREE_ROOT):
    """Yield (index row, the original file's bytes or None, its padded resources or None) for every module and plain
    file of the tree, each checked against its record. None bytes: a program, whose resources alone are kept."""
    tree = Path(tree).resolve()
    index = read_index(tree)
    try:
        pictures.warm(tree, index)
        for row in index["modules"]:
            data, padded = module_bytes(tree, row, indexed_assets=index.get('assets', []))
            if (data is None) != (row["rebuild"] == "resources"):
                raise BuildError(f"{row['tree']}: module.json and index.json disagree about what is kept")
            yield row, data, padded
        for row in index["files"]:
            data = pictures.plain(tree, row)
            if len(data) != row["size"] or digest(data) != row["sha256"]:
                raise BuildError(f"{row['tree']} differs from its record")
            yield row, data, None
    except pictures.PictureError as error:
        raise BuildError(str(error)) from error
    finally:
        pictures.forget()


def build(tree: Path = TREE_ROOT, out: Path = BUILD_ROOT, log=print) -> dict:
    """Write every rebuilt file to out/installed/<its path on the disk or in its archive> and out/build.json."""
    out = Path(out).resolve()
    stamp = {"format": "oddballz-build-v1", "files": {}, "resourcesOnly": {}}
    for row, data, padded in rebuild(tree):
        if data is None:
            stamp["resourcesOnly"][row["install"]] = len(padded)
            continue
        target = (out / "installed" / row["install"]).resolve()
        if not target.is_relative_to(out / "installed"):
            raise BuildError(f"{row['install']!r} is not a path inside the build folder")
        write(target, data)
        stamp["files"][row["install"]] = {"size": len(data), "sha256": digest(data)}
    write(out / "build.json", (json.dumps(stamp, indent=1) + "\n").encode("utf-8"))
    log(f"Built {len(stamp['files'])} original files into {out / 'installed'}; "
        f"{len(stamp['resourcesOnly'])} programs are kept as resources only and not written")
    return stamp


def verify(tree: Path = TREE_ROOT, disk_dir: Path | None = None, esp_dir: Path | None = None) -> dict:
    """{"compared": counts, "problems": [...]}: every file rebuilt from the tree and checked against its record;
    with disk_dir also against the disk itself, with every file of the disk accounted for; with esp_dir against the
    downloadable eggs' cabinets: each cabinet's size and SHA-256 and every file in it."""
    tree = Path(tree).resolve()
    problems, counts = [], {"modules": 0, "files": 0, "resources": 0, "programs": 0, "pictures": 0, "bytes": 0}
    made = {}  # by where the file came from: {"archive", "path"}, {"disk"}, {"cabinet", "path"} or {"rerelease"}

    def key(source: dict) -> str:
        return json.dumps(source, sort_keys=True)

    try:
        index = read_index(tree)
        counts["pictures"] = pictures.check(tree, problems)
        for row, data, padded in rebuild(tree):
            made[key(row["source"])] = (row, data, padded)
            counts["modules" if padded is not None else "files"] += 1
            counts["resources"] += len(padded or ())
            counts["programs"] += data is None
            counts["bytes"] += len(data or b"")
    except (BuildError, OSError, KeyError, ValueError) as error:
        problems.append(f"tree: {error}")
        return {"compared": counts, "problems": problems}
    if disk_dir is not None:
        counts.update(disk=0, notImported=0)
        skipped = {key(row["source"]): row for row in index["notImported"]}
        disk = Disk(Path(disk_dir))
        if {row["name"]: row["sha256"] for row in index["disk"]} != {name: digest(data) for name, data in disk.files.items()}:
            problems.append("disk: its files are not the ones the index records")
        for item in disk.installed():
            source = {"archive": item.archive, "path": item.path} if item.archive else {"disk": item.path}
            if place(item.archive, item.path)[0] == "skip":
                row = skipped.pop(key(source), None)
                if row is None or (row["size"], row["sha256"]) != (len(item.data), digest(item.data)):
                    problems.append(f"disk: {item.path} is not the file the index records as not imported")
                counts["notImported"] += 1
                continue
            row, data, padded = made.pop(key(source), (None, None, None))
            if row is None or (row["size"], row["sha256"]) != (len(item.data), digest(item.data)):
                problems.append(f"disk: {item.path} is not the file the index records")
            elif data is not None and data != item.data:
                problems.append(f"disk: {item.path} is not rebuilt exactly")
            elif data is None and any(item.data[offset:offset + len(blob)] != blob for offset, blob in padded):
                problems.append(f"disk: a resource of {item.path} is not rebuilt exactly")
            counts["disk"] += 1
        problems += [f"disk: {row['install']} is in the tree and not on the disk" for row, _, _ in made.values()
                     if "cabinet" not in row["source"] and "rerelease" not in row["source"]]
        problems += [f"disk: {row['source']} is recorded as not imported and not on the disk" for row in skipped.values()]
    if esp_dir is not None:
        counts.update(cabinets=0, downloaded=0)
        downloads = Downloads(Path(esp_dir))
        if {row["name"]: row["sha256"] for row in index.get("downloads", [])} \
                != {name: digest(data) for name, data in downloads.files.items()}:
            problems.append("downloads: the folder's cabinets are not the ones the index records")
        for package in downloads.packages:
            for path, data in package.files.items():
                row, rebuilt, _ = made.pop(key({"cabinet": package.name, "path": path}), (None, None, None))
                if row is None or (row["size"], row["sha256"]) != (len(data), digest(data)):
                    problems.append(f"downloads: {path} of {package.name} is not the file the index records")
                elif rebuilt != data:
                    problems.append(f"downloads: {path} of {package.name} is not rebuilt exactly")
                counts["downloaded"] += 1
            counts["cabinets"] += 1
        problems += [f"downloads: {row['source']['path']} of {row['source']['cabinet']} is in the tree and not in the "
                     "folder" for row, _, _ in made.values() if "cabinet" in row["source"]]
    return {"compared": counts, "problems": problems}
