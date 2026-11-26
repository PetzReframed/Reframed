"""JPEG XL forms of the application bundle's byte files (docs formats/jpeg-xl-pictures.md, "Shipped pictures"). Layout and
reader: web/shared/browser-packet-form.js.

A byte file of the bundle (server/petz/native_application_bundle.py) that holds pictures of the game as Windows bitmaps
(RT_BITMAP and BMP resources of its modules, loose .bmp files) is published only as its JPEG XL form: the byte file
without those pictures' bytes, and each different picture as a package of web/shared/browser-picture-jxl.js made from the
asset tree's .jxl file and recipe, so that the stream the browser decodes is the tree's own. The plain byte file is
never written. A picture is found at its places in the byte file (the packets' $nativeBytes ranges and the resources of
every whole module the manifest lists) by its size and SHA-256, against the tree's records. Every form is rebuilt into
its byte file by Node through the browser's own code (tools/petz/bundle_jxl.mjs) before the manifest names it; a form that
does not give the byte file back exactly stops the bundle's export. The browser rebuilds the byte file from its form
when the game needs it (web/petz/native-application-loader.js); a reader on this machine takes rebuilt(), in memory.

Version 2 of the form (docs formats/converted-formats.md) also carries sprites, PCM sounds and body animations as packages of
web/shared/browser-sprite-package.js, browser-sound-flac.js and browser-animation-package.js: converted_places finds
them in the byte files and has Node make the packages with those modules (tools/petz/bundle_formats.mjs), each kept
only where it rebuilds its bytes and is smaller after brotli than they are. A sound the asset tree holds as a .flac
file travels as that stream (tree_pictures answers the tree's streams as its "sounds"), with the recipe of the bytes
the sound has in the byte file; any other PCM sound as the project's own encoder's stream. A form without such a
package is version 1, as before.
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
FORMATS_BRIDGE = Path(__file__).resolve().parent / "bundle_formats.mjs"
CONVERTED_TYPES = ("SPR", "WAV", "BDT")  # resources of a whole module that may travel as a package of kind 1, 2, 3
PICTURE_TYPES = (2, "BMP")  # RT_BITMAP (a packed DIB) and the game's BMP resources (a .bmp file)


class FormError(ValueError):
    """A form that does not rebuild its byte file, or a step that cannot be taken."""


def digest(data: bytes) -> str:
    return sha256(data).hexdigest()


class TreeForms(dict):
    """tree_pictures' answer: the tree's pictures, and as "sounds" its FLAC streams ({SHA-256 of the bytes a sound has
    in the game: its .flac file}, tools/petz/assets/sounds_flac.py streams), which converted_places ships."""
    sounds: dict = {}


def tree_pictures(tree: Path) -> dict:
    """{SHA-256 of the bytes a picture has in the game: (their length, the recipe that rebuilds exactly those bytes,
    the .jxl file)} for every picture the tree records. An RT_BITMAP resource is a packed DIB: the tree records the .bmp
    file its kind writes, 14 bytes longer, so its recipe loses the file header (and keeps every other field). The
    answer also carries the tree's FLAC sounds (TreeForms)."""
    from tools.petz.assets.build import place
    from tools.petz.assets.pictures import expand, palettes
    from tools.petz.assets.sounds_flac import streams
    tree = Path(tree)
    index = json.loads((tree / "index.json").read_text(encoding="utf-8"))
    table, found = palettes(tree), TreeForms()
    found.sounds = {identity: str(path) for identity, path in streams(tree, index).items()}
    for row in index["modules"]:
        doc = json.loads((tree / row["tree"] / "module.json").read_text(encoding="utf-8"))
        for entry in doc["entries"]:
            if "picture" not in entry or entry["type"] not in PICTURE_TYPES or entry["sha256"] in found:
                continue
            recipe = expand(entry["picture"], table)
            if recipe["size"] == entry["size"] + 14 and recipe["head"].startswith("424d"):
                recipe = {**recipe, "head": recipe["head"][28:], "size": entry["size"], "sha256": entry["sha256"]}
            if (recipe["size"], recipe["sha256"]) == (entry["size"], entry["sha256"]):
                found[entry["sha256"]] = (entry["size"], recipe, tree / place(row["tree"], entry["file"], doc.get("shared", {})))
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


def form(data: bytes, places: list, pictures: dict, converted: dict | None = None) -> bytes:
    """The form of a byte file whose pictures lie at places [(offset, length, SHA-256)]. A place whose SHA-256 is in
    converted ({SHA-256: (kind, package)}, from converted_places) is a sprite, sound or animation instead; with one
    such package the form is version 2 and names each package's kind."""
    order, packages, kinds, table = {}, [], [], []
    for offset, length, identity in places:
        if identity not in order:
            order[identity] = len(packages)
            if converted and identity in converted:
                kind, made = converted[identity]
            else:
                _, recipe, path = pictures[identity]
                kind, made = 0, package(recipe, Path(path).read_bytes())
            packages.append(made)
            kinds.append(kind)
        table.append(struct.pack("<III", offset, length, order[identity]))
    rest, at = bytearray(), 0
    for offset, length, _ in places:
        rest += data[at:offset]
        at = offset + length
    rest += data[at:]
    version = 2 if any(kinds) else VERSION
    head = MAGIC + bytes((version, 0, 0, 0)) + struct.pack("<II", len(places), len(packages))
    lengths = b"".join(struct.pack("<I", len(p)) for p in packages) + (bytes(kinds) if version == 2 else b"")
    return head + b"".join(table) + lengths + bytes(rest) + b"".join(packages)


def converted_places(files: dict, references: dict, modules: dict, found: dict, sounds: dict | None = None) -> tuple[dict, dict]:
    """The sprites, PCM sounds and body animations of the byte files, beside their pictures: (found with their places
    added, {SHA-256: (kind, package)}). found is picture_places' answer and is not changed.

    Candidates are the packets' references and the SPR, WAV and BDT resources of every whole module, without those
    that touch a picture's place or one another (the shorter one stays). Node tells what each is by its bytes and
    packs it with the browser's own modules (tools/petz/bundle_formats.mjs): a RIFF/WAVE file as a sound, a version
    15 BDT as an animation of one of the ball counts the byte files' BHDs give, anything else as a sprite. It answers
    only packages that rebuild their bytes and are smaller after brotli (quality 5) than those bytes after brotli, so
    most candidates (text, ADPCM sounds, 8-bit sprites) stay where they are. A byte file with no picture and no
    package stays a plain file.

    sounds ({SHA-256 of a sound's bytes in the game: the asset tree's .flac file of it}, tree_pictures(...).sounds): such
    a sound's package holds that stream, not one encoded here, with the recipe of the range's own bytes, under the same
    two conditions. A tree stream that does not rebuild the range's bytes is not used: the sound is packed with the
    project's encoder, as a sound the tree does not hold as FLAC is."""
    from bisect import bisect_left
    from tools.petz.assets.pe import PeError, read_pe
    ranges, balls = {name: set(spans) for name, spans in references.items()}, set()
    for target, base, size, _ in modules.values():
        try:
            module = read_pe(bytes(files[target][base:base + size]))
        except PeError:
            continue
        if module.resource_section is None:
            continue
        section = module.sections[module.resource_section]
        for entry in module.entries:
            if entry.type in CONVERTED_TYPES or entry.type == "BHD":
                ranges.setdefault(target, set()).add((base + section.offset + entry.rva - section.rva, entry.size))
    chosen = {}
    for name, spans in ranges.items():
        data = files.get(name)
        if data is None:
            continue
        taken = sorted((offset, offset + length) for offset, length, _ in found.get(name, ()))
        kept = []
        for offset, length in sorted(spans, key=lambda span: (span[1], span[0])):
            end = offset + length
            if length < 8 or end > len(data):
                continue
            count = data[offset + 6] + 256 * data[offset + 7]
            if length >= 40 and data[offset + 4] == 15 and data[offset + 5] == 0 and 1 <= count <= 256 and data[offset:offset + 4] != b"RIFF":
                balls.add(count)  # a BHD (version 15): the ball count of its animations
                continue
            at = bisect_left(taken, (offset, offset))
            if (at and taken[at - 1][1] > offset) or (at < len(taken) and taken[at][0] < end):
                continue
            taken.insert(at, (offset, end))
            kept.append((offset, length))
        if kept:
            chosen[name] = sorted(kept)
    if not chosen:
        return found, {}
    node, names = _node(), sorted(chosen, key=lambda name: -len(files[name]))
    count = _workers(len(names))
    shares, running, converted, result = [names[worker::count] for worker in range(count)], [], {}, dict(found)
    with tempfile.TemporaryDirectory(prefix="petz-bundle-formats-") as temp:
        for number, share in enumerate(shares):
            tasks = []
            for at, name in enumerate(share):
                source = Path(temp) / f"{number}-{at}.bin"
                source.write_bytes(files[name])
                tasks.append({"file": str(source), "out": str(source) + ".packages", "ranges": chosen[name]})
            job = Path(temp) / f"job-{number}.json"
            job.write_text(json.dumps({"balls": sorted(balls), "sounds": sounds or {}, "tasks": tasks}), encoding="utf-8")
            running.append((tasks, subprocess.Popen([node, str(FORMATS_BRIDGE), str(job)], stdout=subprocess.PIPE, stderr=subprocess.PIPE)))
        failures = []
        for share, (tasks, process) in zip(shares, running):
            out, err = process.communicate()
            if process.returncode:
                failures.append(f"tools/petz/bundle_formats.mjs failed: {err.decode('utf-8', 'replace').strip()[-400:]}")
                continue
            for name, task, rows in zip(share, tasks, json.loads(out)["results"]):
                if not rows:
                    continue
                data, packed, places = files[name], Path(task["out"]).read_bytes(), list(found.get(name, ()))
                for index, kind, start, size in rows:
                    offset, length = task["ranges"][index]
                    identity = digest(bytes(data[offset:offset + length]))
                    converted.setdefault(identity, (kind, packed[start:start + size]))
                    places.append((offset, length, identity))
                result[name] = sorted(places)
        if failures:
            raise FormError("; ".join(failures))
    return result, converted


def _node() -> str:
    node = shutil.which("node")
    if node is None:
        raise FormError("The JPEG XL forms of the bundle need Node.js (tools/petz/bundle_jxl.mjs); install Node.js")
    return node


def _workers(count: int) -> int:
    return max(1, min(count, (os.cpu_count() or 2) // 2, 4))


def check_forms(tasks: list) -> None:
    """Rebuild each form [{form: path, size, sha256, name}] in Node through web/shared/browser-packet-form.js; a form that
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
    decoder. The help viewer rebuilds the BMP in memory (web/shared/browser-help-viewer.js). A picture the tree does not hold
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
    """The byte file a form file rebuilds, in memory (Node through web/shared/browser-packet-form.js), checked against its
    size and SHA-256: for a reader on this machine (tests, tools). Nothing is written."""
    done = subprocess.run([_node(), str(BRIDGE), "--rebuild", str(path), str(size)], capture_output=True)
    if done.returncode:
        raise FormError(f"{Path(path).name}: its JPEG XL form does not rebuild ({done.stderr.decode('utf-8', 'replace').strip()[-400:]})")
    if len(done.stdout) != size or digest(done.stdout) != sha256_hex:
        raise FormError(f"{Path(path).name}: its JPEG XL form does not rebuild its byte file")
    return done.stdout
