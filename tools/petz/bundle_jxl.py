"""JPEG XL forms of the application bundle's byte files (docs jpeg-xl-pictures.md, "Shipped pictures"). Layout and
reader: web/petz/native-application-jxl.js.

A byte file of the bundle (server/petz/native_application_bundle.py) that holds pictures of the game as Windows bitmaps
(RT_BITMAP and BMP resources of its modules, loose .bmp files) is published only as its JPEG XL form: the byte file
without those pictures' bytes, and each different picture as a package of web/shared/browser-picture-jxl.js made from the
asset tree's .jxl file and recipe, so that the stream the browser decodes is the tree's own. The plain byte file is
never written. A picture is found at its places in the byte file (the packets' $nativeBytes ranges and the resources of
every whole module the manifest lists) by its size and SHA-256, against the tree's records. Every form is rebuilt into
its byte file by Node through the browser's own code (tools/petz/bundle_jxl.mjs) before the manifest names it; a form that
does not give the byte file back exactly stops the bundle's export. The browser rebuilds the byte file from its form
when the game needs it (web/petz/native-application-loader.js); a reader on this machine takes rebuilt(), in memory.
"""

from __future__ import annotations

from hashlib import sha256
import json
import os
from pathlib import Path
import shutil
import struct
import subprocess
import tempfile

MAGIC = b"PZJF"
VERSION = 1
PACKAGE = b"PZJX"
BRIDGE = Path(__file__).resolve().parent / "bundle_jxl.mjs"
PICTURE_TYPES = (2, "BMP")  # RT_BITMAP (a packed DIB) and the game's BMP resources (a .bmp file)


class FormError(ValueError):
    """A form that does not rebuild its byte file, or a step that cannot be taken."""


def digest(data: bytes) -> str:
    return sha256(data).hexdigest()


def tree_pictures(tree: Path) -> dict:
    """{SHA-256 of the bytes a picture has in the game: (their length, the recipe that rebuilds exactly those bytes,
    the .jxl file)} for every picture the tree records. An RT_BITMAP resource is a packed DIB: the tree records the .bmp
    file its kind writes, 14 bytes longer, so its recipe loses the file header (and keeps every other field)."""
    from tools.petz.assets.pictures import expand, palettes
    tree = Path(tree)
    index = json.loads((tree / "index.json").read_text(encoding="utf-8"))
    table, found = palettes(tree), {}
    for row in index["modules"]:
        doc = json.loads((tree / row["tree"] / "module.json").read_text(encoding="utf-8"))
        for entry in doc["entries"]:
            if "picture" not in entry or entry["type"] not in PICTURE_TYPES or entry["sha256"] in found:
                continue
            recipe = expand(entry["picture"], table)
            if recipe["size"] == entry["size"] + 14 and recipe["head"].startswith("424d"):
                recipe = {**recipe, "head": recipe["head"][28:], "size": entry["size"], "sha256": entry["sha256"]}
            if (recipe["size"], recipe["sha256"]) == (entry["size"], entry["sha256"]):
                found[entry["sha256"]] = (entry["size"], recipe, tree / row["tree"] / entry["file"])
    for row in index["files"]:
        if "picture" in row and row["sha256"] not in found:
            found[row["sha256"]] = (row["size"], expand(row["picture"], table), tree / row.get("storedAt", row["tree"]))
        for item in row.get("pictures", ()):  # the help's pictures, the Petz 4 rows' bitmaps (a DIB recorded as one)
            if item["sha256"] not in found:
                found[item["sha256"]] = (item["size"], expand(item["picture"], table), tree / item["file"])
    return found


def picture_places(files: dict, references: dict, modules: dict, pictures: dict) -> dict:
    """{byte file name: [(offset, length, SHA-256)]}: where the tree's pictures lie in the byte files (files: {name:
    bytes}), in increasing order. Candidates are the packets' references (references: {name: {(offset, length)}}) and
    the RT_BITMAP and BMP resources of every whole module (modules: {install path: [byte file, offset, size, SHA-256]};
    a picture no packet reads still travels in its module); each is taken by the SHA-256 of its bytes."""
    from tools.petz.assets.pe import PeError, read_pe
    ranges = {name: set(found) for name, found in references.items()}
    for target, base, size, _ in modules.values():
        try:
            module = read_pe(bytes(files[target][base:base + size]))
        except PeError:
            continue
        if module.resource_section is None:
            continue
        section = module.sections[module.resource_section]
        for entry in module.entries:
            if entry.type in PICTURE_TYPES:
                ranges.setdefault(target, set()).add((base + section.offset + entry.rva - section.rva, entry.size))
    sizes, found = {length for length, _, _ in pictures.values()}, {}
    for name, candidates in ranges.items():
        data = files.get(name)
        wanted = sorted((offset, length) for offset, length in candidates if length in sizes)
        if data is None or not wanted:
            continue
        places, end = [], 0
        for offset, length in wanted:
            if offset + length > len(data):
                continue
            identity = digest(data[offset:offset + length])
            if identity not in pictures or pictures[identity][0] != length:
                continue
            if offset < end:
                if places and places[-1][:2] == (offset, length):
                    continue  # the same range named twice
                raise FormError(f"{name}: two pictures overlap at byte {offset}")
            places.append((offset, length, identity))
            end = offset + length
        if places:
            found[name] = places
    return found


def package(recipe: dict, jxl: bytes) -> bytes:
    """A package of web/shared/browser-picture-jxl.js (writeBrowserPictureJxlPackage): 'PZJX', version 1, the recipe's JSON."""
    text = json.dumps(recipe, separators=(",", ":")).encode("utf-8")
    return PACKAGE + bytes((1, 0, 0, 0)) + struct.pack("<I", len(text)) + text + jxl


def form(data: bytes, places: list, pictures: dict) -> bytes:
    """The JPEG XL form of a byte file whose pictures lie at places [(offset, length, SHA-256)]."""
    order, packages, table = {}, [], []
    for offset, length, identity in places:
        if identity not in order:
            _, recipe, path = pictures[identity]
            order[identity] = len(packages)
            packages.append(package(recipe, Path(path).read_bytes()))
        table.append(struct.pack("<III", offset, length, order[identity]))
    rest, at = bytearray(), 0
    for offset, length, _ in places:
        rest += data[at:offset]
        at = offset + length
    rest += data[at:]
    head = MAGIC + bytes((VERSION, 0, 0, 0)) + struct.pack("<II", len(places), len(packages))
    return head + b"".join(table) + b"".join(struct.pack("<I", len(p)) for p in packages) + bytes(rest) + b"".join(packages)


def _node() -> str:
    node = shutil.which("node")
    if node is None:
        raise FormError("The JPEG XL forms of the bundle need Node.js (tools/petz/bundle_jxl.mjs); install Node.js")
    return node


def _workers(count: int) -> int:
    return max(1, min(count, (os.cpu_count() or 2) // 2, 4))


def check_forms(tasks: list) -> None:
    """Rebuild each form [{form: path, size, sha256, name}] in Node through web/petz/native-application-jxl.js; a form that
    does not give its byte file back exactly raises FormError."""
    if not tasks:
        return
    node, running = _node(), []
    order = sorted(range(len(tasks)), key=lambda at: -tasks[at]["size"])
    count = _workers(len(tasks))
    shares = [order[worker::count] for worker in range(count)]
    with tempfile.TemporaryDirectory(prefix="petz-jxl-forms-") as temp:
        for number, share in enumerate(shares):
            job = Path(temp) / f"rebuild-{number}.json"
            job.write_text(json.dumps({"tasks": [{key: str(tasks[at][key]) if key == "form" else tasks[at][key]
                                                  for key in ("form", "size", "sha256")} for at in share]}), encoding="utf-8")
            running.append(subprocess.Popen([node, "--expose-gc", str(BRIDGE), str(job)], stdout=subprocess.PIPE, stderr=subprocess.PIPE))
        failures = []
        for share, process in zip(shares, running):
            out, err = process.communicate()
            if process.returncode:
                failures.append(f"tools/petz/bundle_jxl.mjs failed: {err.decode('utf-8', 'replace').strip()[-400:]}")
                continue
            for at, result in zip(share, json.loads(out)["results"]):
                if not result.get("ok"):
                    failures.append(f"{tasks[at].get('name', tasks[at]['form'])}: its JPEG XL form does not rebuild it "
                                    f"({result.get('error', 'unknown')})")
    if failures:
        raise FormError("; ".join(failures))


def help_pictures(packet: bytes, tree: Path) -> bytes:
    """The help packet (server/petz/native_help_resources.py) as shipped: each picture's BMP ("data", base64) gives way to the
    package of the tree's picture recorded for it ("jxl", base64; tools/petz/assets/pictures.py help_records, which
    python -m tools.petz.assets pictures stores with libjxl's cjxl), checked to rebuild that BMP exactly with the vendored
    decoder. The help viewer rebuilds the BMP in memory (web/petz/browser-help-viewer.js). A picture the tree does not hold
    stops the build."""
    import base64
    from tools.petz.assets.pictures import help_records, unpack
    value = json.loads(packet)
    bitmaps = [item for item in value.get("bitmaps") or () if "data" in item]
    if not bitmaps:
        return packet
    records, items = help_records(tree), []
    for item in bitmaps:
        bitmap = base64.b64decode(item["data"], validate=True)
        if digest(bitmap) not in records:
            raise FormError(f"the help picture {item['name']} is not among the tree's pictures: python -m tools.petz.assets "
                            "pictures --jxl-tools DIR stores it")
        recipe, path = records[digest(bitmap)]
        items.append((item, bitmap, recipe, Path(path).read_bytes()))
    for (item, bitmap, recipe, jxl), made in zip(items, unpack([(jxl, recipe) for _, _, recipe, jxl in items])):
        if made != bitmap:
            raise FormError(f"the tree's picture of the help's {item['name']} does not rebuild it")
        del item["data"]
        item["jxl"] = base64.b64encode(package(recipe, jxl)).decode("ascii")
    return json.dumps(value, separators=(",", ":")).encode("utf-8")


def rebuilt(path: Path, size: int, sha256_hex: str) -> bytes:
    """The byte file a form file rebuilds, in memory (Node through web/petz/native-application-jxl.js), checked against its
    size and SHA-256: for a reader on this machine (tests, tools). Nothing is written."""
    done = subprocess.run([_node(), str(BRIDGE), "--rebuild", str(path), str(size)], capture_output=True)
    if done.returncode:
        raise FormError(f"{Path(path).name}: its JPEG XL form does not rebuild ({done.stderr.decode('utf-8', 'replace').strip()[-400:]})")
    if len(done.stdout) != size or digest(done.stdout) != sha256_hex:
        raise FormError(f"{Path(path).name}: its JPEG XL form does not rebuild its byte file")
    return done.stdout
