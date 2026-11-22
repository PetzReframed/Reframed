"""The tree's pictures as JPEG XL (Petz5Reframed-Docs/jpeg-xl-pictures.md, asset-layout.md).

resources/petz/ holds a Windows bitmap as <stem>.jxl, a lossless picture any JPEG XL viewer opens (a palette bitmap as its
palette colours), and a recipe that puts the bitmap's exact bytes back together: the value "picture" in the record
that describes the file, the resource's row in module.json or the file's row in index.json "files". Recipes of palette
bitmaps name their colour table by a key into index.json "pictures" "palettes", where each table is stored once.
The kind converters never see any of this: they write and read .bmp bytes as before. extract, add and accept store
what the kinds write (rename, store); the build, verify and accept read it back (bitmaps, plain), every rebuilt bitmap
checked against the SHA-256 its recipe records.

Decoding is the game's own: web/shared/browser-picture-jxl.js with the vendored decoder, run by Node through
tools/petz/picture_jxl.mjs, so the build needs Node.js and nothing else. Encoding uses libjxl's cjxl, and reading a .jxl
that a paint program saved uses its djxl; both are development tools that are not part of the repository: their
folder comes from PETZ_JXL_TOOLS (python -m tools.petz.assets ... --jxl-tools DIR sets it). cjxl's stream is checked
exact with djxl, and its recipe is made with the vendored decoder, which gives a few colours back one step off
(the recipe's "fixes"). Without the tools nothing is stored: packing refuses and says how to point at them. Only a
test may pack with the vendored encoder, by asking for it: PETZ_JXL_ENCODER=vendored (its streams decode more slowly).
"""

from __future__ import annotations

import base64
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
import json
import os
from pathlib import Path
import shutil
import struct
import subprocess
import tempfile

FORMAT = "petz-picture-jxl-v1"
SUFFIX = ".jxl"
TOOLS = "PETZ_JXL_TOOLS"
VENDORED = "PETZ_JXL_ENCODER"  # tests only: "vendored" packs with the codec the game ships instead of libjxl's cjxl
# Lossless, effort 7, the second faster-decoding tier (jpeg-xl-pictures.md gives the measurements); one thread, so
# that the same bitmap always makes the same stream.
ENCODER = ("-d", "0", "-e", "7", "--faster_decoding=2", "--num_threads=0")
BRIDGE = Path(__file__).resolve().parents[1] / "picture_jxl.mjs"
# The bounds of web/shared/browser-picture-jxl.js for the project's own tree: no bound on a side.
LIMIT_BYTES, LIMIT_PIXELS = 16 * 1024 * 1024, 4194304
ORDER = ("sha256", "size", "width", "height", "bits", "head", "palette", "pad", "tail", "defaults", "indices", "fixes")


class PictureError(ValueError):
    """A picture that does not rebuild its bitmap, or a bitmap the tree cannot hold as a picture."""


def digest(data: bytes) -> str:
    return sha256(data).hexdigest()


# --- Windows bitmaps ------------------------------------------------------------------------------------------------

def layout(data: bytes) -> dict:
    """Where a .bmp file's (or packed DIB's) pixels are, as browserPictureJxlLayout reads it; PictureError for a bitmap
    that is not stored as a picture (compressed, another depth or header, damaged, over the bounds)."""
    if len(data) > LIMIT_BYTES:
        raise PictureError("size")
    base = 14 if data[:2] == b"BM" else 0
    if len(data) < base + 4:
        raise PictureError("corrupt")
    header = struct.unpack_from("<I", data, base)[0]
    if header not in (40, 108, 124):
        raise PictureError("header")
    if len(data) < base + header:
        raise PictureError("corrupt")
    width, signed, planes, bits, compression = struct.unpack_from("<iiHHI", data, base + 4)
    used = struct.unpack_from("<I", data, base + 32)[0]
    if planes != 1:
        raise PictureError("header")
    if compression:
        raise PictureError("compression")
    if bits not in (1, 4, 8, 24):
        raise PictureError("bits")
    height = abs(signed)
    if width <= 0 or not signed or width * height > LIMIT_PIXELS:
        raise PictureError("dimensions")
    colours = (used or 1 << bits) if bits <= 8 else used
    if bits <= 8 and colours > 1 << bits:
        raise PictureError("corrupt")
    palette, stride = base + header, (width * bits + 31) // 32 * 4
    at = palette + colours * 4
    if base:
        offset = struct.unpack_from("<I", data, 10)[0]
        if offset < at:
            raise PictureError("corrupt")
        at = offset
    if at + stride * height > len(data):
        raise PictureError("corrupt")
    return {"base": base, "header": header, "width": width, "height": height, "bits": bits, "topDown": signed < 0,
            "stride": stride, "palette": palette, "colours": colours, "pixels": at, "end": at + stride * height}


def packs(data: bytes) -> bool:
    """Whether a bitmap is stored as a picture (every bitmap of the game is)."""
    try:
        layout(data)
    except (PictureError, struct.error):
        return False
    return True


def _indices(row: bytes, width: int, bits: int) -> bytes:
    if bits == 8:
        return row[:width]
    if bits == 4:
        return bytes(row[x >> 1] >> (0 if x & 1 else 4) & 15 for x in range(width))
    return bytes(row[x >> 3] >> (7 - (x & 7)) & 1 for x in range(width))


def colours(data: bytes) -> tuple[int, int, bytes]:
    """(width, height, RGB bytes from the top left) of a bitmap: the picture its .jxl shows. A palette index past the
    colour table is black."""
    found = layout(data)
    width, height, bits, stride = found["width"], found["height"], found["bits"], found["stride"]
    tables = None
    if bits <= 8:
        table = data[found["palette"]:found["palette"] + 4 * found["colours"]]
        tables = [bytes(table[4 * k + part] if k < found["colours"] else 0 for k in range(256)) for part in (2, 1, 0)]
    out = bytearray(width * height * 3)
    for y in range(height):
        start = found["pixels"] + (y if found["topDown"] else height - 1 - y) * stride
        row, line = data[start:start + stride], slice(y * width * 3, (y + 1) * width * 3)
        if bits == 24:
            out[line] = _swap(row[:width * 3])
        else:
            index = _indices(row, width, bits)
            made = bytearray(width * 3)
            made[0::3], made[1::3], made[2::3] = (index.translate(part) for part in tables)
            out[line] = made
    return width, height, bytes(out)


def _swap(row: bytes) -> bytes:
    """BGR triples as RGB (and back)."""
    made = bytearray(len(row))
    made[0::3], made[1::3], made[2::3] = row[2::3], row[1::3], row[0::3]
    return bytes(made)


def rebuild(recipe: dict, width: int, height: int, rgb: bytes) -> bytes:
    """The bitmap of an edited picture, in the layout its recipe records: the same headers, depth, colour table and
    trailing bytes, the sizes in the headers following a new width or height. A palette bitmap takes for each colour
    the entry the recipe gives it (the lowest one with that colour, or the one "defaults" names); a colour outside
    the colour table is refused. While the size is the recorded one, row padding is kept and a pixel the recipe lists
    with another entry ("indices") keeps that entry when its colour is still that entry's: the recorded picture
    itself gives the recorded bitmap. With another size the padding is zero."""
    head = bytearray.fromhex(recipe["head"])
    base = 14 if head[:2] == b"BM" else 0
    bits = recipe["bits"]
    old_stride, stride = (recipe["width"] * bits + 31) // 32 * 4, (width * bits + 31) // 32 * 4
    change = stride * height - old_stride * recipe["height"]
    if (width, height) != (recipe["width"], recipe["height"]):
        if width * height > LIMIT_PIXELS:
            raise PictureError(f"{width}x{height} is more than the {LIMIT_PIXELS} pixels a picture of the tree may have")
        signed = struct.unpack_from("<i", head, base + 8)[0]
        struct.pack_into("<ii", head, base + 4, width, -height if signed < 0 else height)
        image = struct.unpack_from("<I", head, base + 20)[0]
        if image:
            struct.pack_into("<I", head, base + 20, image + change)
        if base:
            struct.pack_into("<I", head, 2, struct.unpack_from("<I", head, 2)[0] + change)
    top_down = struct.unpack_from("<i", head, base + 8)[0] < 0
    rows = []
    if bits == 24:
        for y in range(height):
            rows.append(_swap(rgb[y * width * 3:(y + 1) * width * 3]).ljust(stride, b"\0"))
    else:
        header = struct.unpack_from("<I", head, base)[0]
        count = struct.unpack_from("<I", head, base + 32)[0] or 1 << bits
        table = head[base + header:base + header + 4 * count]
        entry: dict = {}
        for k in range(count):
            entry.setdefault(bytes((table[4 * k + 2], table[4 * k + 1], table[4 * k])), k)
        for k in recipe.get("defaults", ()):
            entry[bytes((table[4 * k + 2], table[4 * k + 1], table[4 * k]))] = k
        listed: dict = {}  # row -> [(x, entry)] of the recipe's own exceptions
        if (width, height) == (recipe["width"], recipe["height"]):
            for at in range(0, len(recipe.get("indices", ())), 2):
                position, k = recipe["indices"][at], recipe["indices"][at + 1]
                colour = bytes((table[4 * k + 2], table[4 * k + 1], table[4 * k])) if k < count else b"\0\0\0"
                if rgb[3 * position:3 * position + 3] == colour:
                    listed.setdefault(position // width, []).append((position % width, k))
        strange, pixels = {}, 0  # colours outside the colour table: where each is first seen
        for y in range(height):
            line = rgb[y * width * 3:(y + 1) * width * 3]
            kept = dict(listed.get(y, ()))
            try:
                index = bytes(kept[x // 3] if x // 3 in kept else entry[line[x:x + 3]] for x in range(0, width * 3, 3))
            except KeyError:
                for x in range(width):
                    if x not in kept and line[3 * x:3 * x + 3] not in entry:
                        strange.setdefault(line[3 * x:3 * x + 3].hex(), (x, y))
                        pixels += 1
                continue
            if bits == 8:
                rows.append(index.ljust(stride, b"\0"))
            else:
                per, packed = 8 // bits, bytearray(stride)
                for x, k in enumerate(index):
                    packed[x // per] |= k << 8 - bits * (x % per + 1)
                rows.append(bytes(packed))
        if strange:
            first = ", ".join(f"#{colour} at {x},{y}" for colour, (x, y) in list(strange.items())[:4])
            raise PictureError(f"{pixels} pixels have {len(strange)} colours that are not among "
                               f"the {count} colours of the picture's palette ({first}); the game draws this picture "
                               "with its original palette")
    if not top_down:
        rows.reverse()
    body = bytearray(b"".join(rows))
    if "pad" in recipe and (width, height) == (recipe["width"], recipe["height"]):
        pad, full = bytes.fromhex(recipe["pad"]), width * bits >> 3
        span = stride - full
        for r in range(height):
            for i in range(span):
                body[r * stride + full + i] |= pad[r * span + i]
    return bytes(head) + bytes(body) + bytes.fromhex(recipe.get("tail", ""))


# --- recipes in the tree's records ------------------------------------------------------------------------------------

def compact(recipe: dict, table: dict) -> dict:
    """A recipe of web/shared/browser-picture-jxl.js as the tree's records keep it: without the format (index.json names it
    once) and, for a palette bitmap, with the colour table (everything after the info header) moved to table under a
    key the recipe names ("palette")."""
    made = {key: value for key, value in recipe.items() if key != "format"}
    if recipe["bits"] <= 8:
        head = bytes.fromhex(recipe["head"])
        base = 14 if head[:2] == b"BM" else 0
        cut = base + struct.unpack_from("<I", head, base)[0]
        key = digest(head[cut:])[:12]
        if table.setdefault(key, head[cut:].hex()) != head[cut:].hex():
            raise PictureError(f"two colour tables share the key {key}")
        made["head"], made["palette"] = head[:cut].hex(), key
    return {key: made[key] for key in ORDER if key in made}


def expand(record: dict, table: dict) -> dict:
    """The full recipe of a tree record."""
    made = {"format": FORMAT, **{key: value for key, value in record.items() if key != "palette"}}
    if "palette" in record:
        if record["palette"] not in table:
            raise PictureError(f"index.json has no colour table {record['palette']!r}")
        made["head"] = record["head"] + table[record["palette"]]
    return made


_TABLES: dict = {}


def palettes(game: Path) -> dict:
    """The tree's colour tables (index.json "pictures" "palettes")."""
    path = Path(game) / "index.json"
    stat = path.stat()
    key = (str(path), stat.st_mtime_ns, stat.st_size)
    if key not in _TABLES:
        _TABLES.clear()
        _TABLES[key] = json.loads(path.read_text(encoding="utf-8")).get("pictures", {}).get("palettes", {})
    return _TABLES[key]


# --- the codecs -------------------------------------------------------------------------------------------------------

def tools() -> Path | None:
    """The folder holding cjxl and djxl (PETZ_JXL_TOOLS), or None."""
    folder = os.environ.get(TOOLS)
    if not folder:
        return None
    if not (shutil.which("cjxl", path=folder) and shutil.which("djxl", path=folder)):
        raise PictureError(f"{TOOLS}={folder} does not hold cjxl and djxl")
    return Path(folder)


def encoder() -> Path | None:
    """The folder of libjxl's tools a picture is stored with, or None for the vendored encoder when a test asked for it
    (PETZ_JXL_ENCODER=vendored). Without either, storing a picture is refused: there is no silent fallback."""
    where = tools()
    if where is None and os.environ.get(VENDORED) != "vendored":
        raise PictureError("storing a picture as JPEG XL needs libjxl's cjxl and djxl (version 0.12): set PETZ_JXL_TOOLS to "
                           r"their folder, for example C:\Tools\libjxl-0.12.0\x64-windows-static\bin, or pass --jxl-tools DIR")
    return where


def _workers(count: int) -> int:
    return max(1, min(count, (os.cpu_count() or 2) // 2, 6))


def _bridge(tasks: list, weights: list, folder: Path) -> list:
    """Run tasks of tools/petz/picture_jxl.mjs in a few Node processes; the results in task order."""
    node = shutil.which("node")
    if node is None:
        raise PictureError("The tree's pictures are JPEG XL, which Node.js decodes for the build (tools/petz/picture_jxl.mjs); "
                           "install Node.js")
    order = sorted(range(len(tasks)), key=lambda at: -weights[at])
    shares = [order[worker::_workers(len(tasks))] for worker in range(_workers(len(tasks)))]
    running = []
    for number, share in enumerate(shares):
        job = folder / f"job-{number}.json"
        job.write_text(json.dumps({"tasks": [tasks[at] for at in share]}), encoding="utf-8")
        running.append(subprocess.Popen([node, "--expose-gc", str(BRIDGE), str(job)], stdout=subprocess.PIPE, stderr=subprocess.PIPE))
    results: list = [None] * len(tasks)
    for share, process in zip(shares, running):
        out, err = process.communicate()
        if process.returncode:
            raise PictureError(f"tools/petz/picture_jxl.mjs failed: {err.decode('utf-8', 'replace').strip()[-400:]}")
        for at, result in zip(share, json.loads(out)["results"]):
            results[at] = result
    return results


_BITMAPS: dict = {}  # sha256 of a picture and its recipe -> the bitmap (forget() empties it)


def unpack(items: list, strict: bool = True) -> list:
    """The bitmaps of [(jxl bytes, full recipe)], each checked against its recipe's SHA-256 by the unpacker. With
    strict a picture that does not rebuild raises PictureError; without, its place holds the PictureError."""
    keys = [digest(jxl + json.dumps(recipe, sort_keys=True).encode("utf-8")) for jxl, recipe in items]
    failed: dict = {}
    wanted = {key: item for key, item in zip(keys, items) if key not in _BITMAPS}
    if wanted:
        with tempfile.TemporaryDirectory(prefix="petz-jxl-") as temp:
            folder, tasks = Path(temp), []
            for number, (jxl, recipe) in enumerate(wanted.values()):
                (folder / f"{number}.jxl").write_bytes(jxl)
                tasks.append({"op": "unpack", "jxl": str(folder / f"{number}.jxl"), "recipe": recipe,
                              "out": str(folder / f"{number}.bmp")})
            weights = [recipe.get("width", 0) * recipe.get("height", 0) if isinstance(recipe, dict) else 0
                       for _, recipe in wanted.values()]
            for number, (key, result) in enumerate(zip(wanted, _bridge(tasks, weights, folder))):
                if result.get("ok"):
                    _BITMAPS[key] = (folder / f"{number}.bmp").read_bytes()
                else:
                    failed[key] = PictureError(result.get("error", "unknown"))
    for key in keys:
        if strict and key in failed:
            raise failed[key]
    return [failed[key] if key in failed else _BITMAPS[key] for key in keys]


def forget() -> None:
    """Let go of the bitmaps unpack keeps (a build holds every picture of the tree at once)."""
    _BITMAPS.clear()


def _run(command: list) -> None:
    done = subprocess.run(command, capture_output=True)
    if done.returncode:
        raise PictureError(f"{Path(command[0]).name} failed: {done.stderr.decode('utf-8', 'replace').strip()[-400:]}")


def _encode(folder: Path, number: int, bitmap: bytes, where: Path) -> None:
    """number.jxl from cjxl, proven lossless by decoding it again with djxl."""
    width, height, rgb = colours(bitmap)
    source, check = folder / f"{number}.ppm", folder / f"{number}.check.ppm"
    source.write_bytes(b"P6\n%d %d\n255\n" % (width, height) + rgb)
    _run([shutil.which("cjxl", path=str(where)), str(source), str(folder / f"{number}.jxl"), *ENCODER, "--quiet"])
    _run([shutil.which("djxl", path=str(where)), str(folder / f"{number}.jxl"), str(check), "--num_threads=0", "--quiet"])
    if check.read_bytes() != source.read_bytes():
        raise PictureError("cjxl's picture does not decode to the bitmap's colours")
    source.unlink()
    check.unlink()


_PACKED: dict = {}  # sha256 of a bitmap -> (full recipe, jxl): equal bitmaps are one stream


def pack(bitmaps: list) -> list:
    """[(full recipe, jxl bytes)] for bitmaps that pack (packs()); each pair is unpacked again and compared. Encoding
    needs libjxl's tools (encoder())."""
    wanted = {digest(bitmap): bitmap for bitmap in bitmaps}
    wanted = {key: bitmap for key, bitmap in wanted.items() if key not in _PACKED}
    if wanted:
        where = encoder()
        with tempfile.TemporaryDirectory(prefix="petz-jxl-") as temp:
            folder, tasks, weights = Path(temp), [], []
            for number, bitmap in enumerate(wanted.values()):
                found = layout(bitmap)
                (folder / f"{number}.bmp").write_bytes(bitmap)
                tasks.append({"op": "pack", "bmp": str(folder / f"{number}.bmp"), "jxl": str(folder / f"{number}.jxl"),
                              "encode": where is None})
                weights.append(found["width"] * found["height"])
            if where is not None:
                with ThreadPoolExecutor(_workers(len(wanted))) as pool:
                    list(pool.map(lambda item: _encode(folder, item[0], item[1], where), enumerate(wanted.values())))
            for number, (key, result) in enumerate(zip(wanted, _bridge(tasks, weights, folder))):
                if not result.get("ok"):
                    raise PictureError(f"a bitmap does not pack ({result.get('error', 'unknown')})")
                _PACKED[key] = (result["recipe"], (folder / f"{number}.jxl").read_bytes())
    return [_PACKED[digest(bitmap)] for bitmap in bitmaps]


def decode(jxl: bytes) -> tuple[int, int, bytes]:
    """(width, height, RGB bytes) of any JPEG XL file, as 8-bit sRGB, with djxl: the exact decoder, which also reads
    the container form, ICC profiles and other sample depths. The samples are taken as they are stored when the file's
    colour space is sRGB in all but rounding (a conversion to sRGB moves no sample by more than one step), else
    converted. A picture with transparent pixels is refused."""
    where = tools()
    if where is None:
        raise PictureError(f"reading an edited .jxl needs libjxl's djxl: set {TOOLS} (or --jxl-tools) to its folder")
    with tempfile.TemporaryDirectory(prefix="petz-jxl-") as temp:
        folder = Path(temp)
        (folder / "edited.jxl").write_bytes(jxl)
        made = []
        for name, extra in (("stored.pam", ()), ("srgb.pam", ("--color_space=RGB_D65_SRG_Rel_SRG",))):
            _run([shutil.which("djxl", path=str(where)), str(folder / "edited.jxl"), str(folder / name),
                  "--bits_per_sample=8", "--num_threads=0", "--quiet", *extra])
            made.append(_pam((folder / name).read_bytes()))
    (width, height, stored), (_, _, converted) = made
    if stored != converted and any(abs(a - b) > 1 for a, b in zip(stored, converted)):
        return width, height, converted
    return width, height, stored


def _pam(data: bytes) -> tuple[int, int, bytes]:
    """(width, height, 8-bit RGB bytes) of a PAM file (grey or colour, with or without alpha). djxl writes deeper
    samples as they are (two bytes each): they are rounded to 8 bits, exactly when the picture held 8-bit values."""
    end = data.index(b"ENDHDR\n")
    fields = dict(line.split(None, 1) for line in data[:end].decode("ascii").splitlines()[1:] if " " in line)
    width, height, depth, top = int(fields["WIDTH"]), int(fields["HEIGHT"]), int(fields["DEPTH"]), int(fields["MAXVAL"])
    body = data[end + 7:]
    if top > 255 and len(body) == 2 * width * height * depth:
        high, low = body[0::2], body[1::2]
        body = high if top == 65535 and high == low else bytes((a * 256 + b) * 255 * 2 // top + 1 >> 1 for a, b in zip(high, low))
    elif top != 255:
        body = b""
    if depth not in (1, 2, 3, 4) or len(body) != width * height * depth:
        raise PictureError("djxl gave a picture that is not grey or colour samples of 8 or 16 bits")
    if depth in (2, 4) and body[depth - 1::depth].count(255) != width * height:
        raise PictureError("the picture has transparent pixels; a Windows bitmap of the game has none")
    if depth >= 3:
        rgb = bytearray(width * height * 3)
        rgb[0::3], rgb[1::3], rgb[2::3] = body[0::depth], body[1::depth], body[2::depth]
        return width, height, bytes(rgb)
    grey = body[0::depth]
    rgb = bytearray(width * height * 3)
    rgb[0::3] = rgb[1::3] = rgb[2::3] = grey
    return width, height, bytes(rgb)


def edited(jxl: bytes, recipe: dict, original: dict | None = None) -> bytes:
    """The bitmap a .jxl that was changed in a paint program stands for, in the layout its (full) recipe records.
    With the recipe of the original it replaced (original), the original picture put back gives the original bitmap."""
    found = decode(jxl)
    if original is not None and found[:2] == (original["width"], original["height"]):
        try:
            first = rebuild(original, *found)
        except PictureError:
            first = b""
        if digest(first) == original["sha256"]:
            return first
    return rebuild(recipe, *found)


# --- the tree ---------------------------------------------------------------------------------------------------------

def stored_name(path: str) -> str:
    return path[:-4] + SUFFIX


def rename(files: dict, entries: list) -> set:
    """Give every bitmap a kind wrote (a .bmp file that packs) its name in the tree, <stem>.jxl, in files and in the
    entries that name it. Returns those names; their values stay the bitmaps until store() packs them."""
    held = set()
    for path in [path for path in files if path.lower().endswith(".bmp") and packs(files[path])]:
        new = stored_name(path)
        if any(new.lower() == other.lower() for other in files):
            raise PictureError(f"{path} and {new} would be one file in the tree")
        files[new] = files.pop(path)
        held.add(new)
        for entry in entries:
            if entry.file == path:
                entry.file = new
    return held


def store(files: dict, held: set, table: dict) -> dict:
    """Pack the bitmaps files holds under the names held: each value becomes the .jxl bytes. Returns {name: the
    recipe as the tree records it}; new colour tables are added to table."""
    names = sorted(held)
    packed = pack([files[name] for name in names])
    records = {}
    for name, (recipe, jxl) in zip(names, packed):
        files[name] = jxl
        records[name] = compact(recipe, table)
    return records


def bitmaps(game: Path, folder: str, rows: list, files: dict, strict: bool = True) -> dict:
    """files (a module folder's, by module path) with every picture its module.json rows record replaced by the bitmap
    it rebuilds. Without strict a picture that does not rebuild keeps its place as the PictureError."""
    held = [(row["file"], row["picture"]) for row in rows if "picture" in row and row["file"] in files]
    held = list(dict(held).items())
    if not held:
        return files
    table = palettes(game)
    try:
        made = unpack([(files[path], expand(record, table)) for path, record in held], strict)
    except PictureError as error:
        raise PictureError(f"{folder}: a picture does not rebuild its recorded bitmap ({error})") from error
    return {**files, **{path: bitmap for (path, _), bitmap in zip(held, made)}}


def plain(game: Path, row: dict) -> bytes:
    """A plain file of the tree as the build copies it: the file's bytes, for a picture the bitmap it rebuilds, and for
    a restored rows' file the file with its bitmaps put back (restored_store)."""
    data = (Path(game) / row.get("storedAt", row["tree"])).read_bytes()
    if restored_rows(row["tree"]) and "pictures" in row:
        items, table = row["pictures"], palettes(game)
        try:
            made = unpack([((Path(game) / item["file"]).read_bytes(), expand(item["picture"], table)) for item in items])
        except PictureError as error:
            raise PictureError(f"{row['tree']}: a picture does not rebuild its recorded bitmap ({error})") from error
        return restored_join(data, {item["sha256"]: bitmap for item, bitmap in zip(items, made)}, row["tree"])
    if "picture" not in row:
        return data
    try:
        return unpack([(data, expand(row["picture"], palettes(game)))])[0]
    except PictureError as error:
        raise PictureError(f"{row['tree']} does not rebuild its recorded bitmap ({error})") from error


def recorded(game: Path, index: dict) -> list:
    """[(tree path, jxl bytes, full recipe)] of every picture the tree's records name."""
    from tools.petz.assets.build import read_file
    game, table, found =Path(game), index.get("pictures", {}).get("palettes", {}), []
    for row in index["modules"]:
        doc = json.loads((game / row["tree"] / "module.json").read_text(encoding="utf-8"))
        for path, record in dict((entry["file"], entry["picture"]) for entry in doc["entries"] if "picture" in entry).items():
            found.append((f"{row['tree']}/{path}", read_file(game, row["tree"], path, doc.get("shared", {})), expand(record, table)))
    for row in index["files"]:
        if "picture" in row:
            found.append((row["tree"], (game / row["tree"]).read_bytes(), expand(row["picture"], table)))
        for item in row.get("pictures", ()):  # the help file's pictures (help_records), the restored rows' (restored_store)
            found.append((item["file"], (game / item["file"]).read_bytes(), expand(item["picture"], table)))
    return found


# The help (help/Petz5.hlp) holds its pictures in WinHelp's own form; the converter (server/petz/native_help_resources.py) makes
# each a BMP for the help viewer. The tree keeps each as a picture of its own, help/pictures/<name>.jxl, recorded in the
# help file's row of index.json under "pictures" ({name, file, size, sha256, picture}); the build sends the viewer these
# pictures (tools/petz/bundle_jxl.py help_pictures), never the BMPs.
HELP_PICTURES = "help/pictures"


def help_bitmaps(game: Path, index: dict) -> list:
    """[(name, BMP bytes)] of the pictures the tree's help file converts to (none without a help file)."""
    from server.petz.native_help_resources import HELP_CONTENTS_FILE, HELP_FILE, convert_help
    rows = {row.get("install"): row for row in index["files"]}
    if HELP_FILE not in rows or HELP_CONTENTS_FILE not in rows:
        return []
    packet = convert_help(plain(Path(game), rows[HELP_FILE]), plain(Path(game), rows[HELP_CONTENTS_FILE]))
    return [(item["name"], base64.b64decode(item["data"], validate=True)) for item in packet["bitmaps"]]


def help_records(game: Path) -> dict:
    """{SHA-256 of a picture's bitmap: (its full recipe, the .jxl path)} for the pictures recorded under "pictures" in
    the rows of index.json (the help file's; the restored rows' files')."""
    game = Path(game)
    index = json.loads((game / "index.json").read_text(encoding="utf-8"))
    table = index.get("pictures", {}).get("palettes", {})
    return {item["sha256"]: (expand(item["picture"], table), game / item["file"])
            for row in index["files"] for item in row.get("pictures", ())}


# The Petz 4 rows restored to the pig and the bunny (server/petz/native_restored_breed_rows.py), one file per species
# (breeds/<species>/restored-rows.json), carry their bitmaps base64 in "encoded": RT_BITMAP 1050 (a packed DIB, the same
# for both) and the bunny's BMP COTTONGREY. The tree keeps each as a picture of its own beside the file,
# breeds/<species>/restored-rows/<name>.jxl, recorded in the file's row of index.json under "pictures" ({name, file,
# size, sha256, picture}); the tree's file leaves those rows' "encoded" out, and plain() puts the rebuilt bitmaps back
# (the file's recorded SHA-256 checks the whole).
RESTORED_NAME = "restored-rows.json"


def restored_rows(tree: str) -> bool:
    """Whether a tree path is a species' restored rows' file (tools/petz/assets/tree.py species_path)."""
    parts = tree.split("/")
    return len(parts) == 3 and parts[0] == "breeds" and parts[2] == RESTORED_NAME


def _restored_text(value: dict) -> bytes:
    return json.dumps(value, indent=1, sort_keys=True).encode("utf-8")  # as the importer writes the file


def restored_join(data: bytes, bitmaps: dict, tree: str) -> bytes:
    """The restored rows' file that the tree's file (data, at tree) stands for, with the bitmaps {SHA-256: bitmap} put
    back."""
    value = json.loads(data)
    for row in value["rows"]:
        if "encoded" not in row:
            if row.get("sha256") not in bitmaps:
                raise PictureError(f"{tree}: no picture holds the bitmap of row {row.get('type')}/{row.get('name')}")
            row["encoded"] = base64.b64encode(bitmaps[row["sha256"]]).decode("ascii")
    return _restored_text(value)


def restored_store(data: bytes, table: dict, tree: str) -> tuple[bytes, list, dict]:
    """A restored rows' file (tree: its tree path) as the tree keeps it: (the file without the bitmaps its rows carry,
    the records of its row's "pictures", {tree path: .jxl bytes}); data itself when it carries none. PictureError when
    the parts would not give the file back exactly."""
    value, found = json.loads(data), {}
    for row in value["rows"]:
        bitmap = base64.b64decode(row["encoded"]) if "encoded" in row and row.get("type") in ("2", "BMP") else b""
        if packs(bitmap) and digest(bitmap) == row.get("sha256"):
            found.setdefault(row["sha256"], (row["name"], bitmap))
            del row["encoded"]
    if not found:
        return data, [], {}
    stripped = _restored_text(value)
    if restored_join(stripped, {key: bitmap for key, (_, bitmap) in found.items()}, tree) != data:
        raise PictureError(f"{tree} is not written as the importer writes it; its bitmaps stay in it")
    items, files = [], {}
    for (name, bitmap), (recipe, jxl) in zip(found.values(), pack([bitmap for _, bitmap in found.values()])):
        target = f"{tree[:-len('.json')]}/{name}{SUFFIX}"
        if target in files:
            raise PictureError(f"two bitmaps of {tree} would both be {target}")
        files[target] = jxl
        items.append({"name": name, "file": target, "size": len(bitmap), "sha256": digest(bitmap), "picture": compact(recipe, table)})
    return stripped, sorted(items, key=lambda item: item["name"]), files


def warm(game: Path, index: dict) -> int:
    """Unpack every picture of the tree at once (several processes), so the build's reads find them; returns their
    number. A picture that does not rebuild is reported by the read that needs it."""
    found = recorded(game, index)
    unpack([(jxl, recipe) for _, jxl, recipe in found], strict=False)
    return len(found)


def check(game: Path, problems: list) -> int:
    """verify: every picture of the tree rebuilds the bitmap its recipe records; returns their number."""
    index = json.loads((Path(game) / "index.json").read_text(encoding="utf-8"))
    found = recorded(game, index)
    for (path, _, _), made in zip(found, unpack([(jxl, recipe) for _, jxl, recipe in found], strict=False)):
        if isinstance(made, PictureError):
            problems.append(f"pictures: {path} does not rebuild its recorded bitmap ({made})")
    return len(found)


def convert(game: Path, log=print) -> int:
    """python -m tools.petz.assets pictures: store every bitmap the tree still holds as a .bmp file as <stem>.jxl with its
    recipe in the records, and remove the .bmp; each picture of the help file the tree does not hold yet as
    help/pictures/<name>.jxl (help_bitmaps); and the bitmaps a restored rows' file still carries as
    breeds/<species>/restored-rows/<name>.jxl (restored_store). Returns the number of pictures stored. Every picture is unpacked
    and compared with its bitmap before anything in the tree changes."""
    from tools.petz.assets.add import mark_same
    from tools.petz.assets.edit import edits
    from tools.petz.assets.extract import module_json, put
    from tools.petz.assets.index import write_index
    from tools.petz.assets.kinds import kinds as registered_kinds
    game = Path(game).resolve()
    if edits(game):
        raise PictureError("the tree records accepted edits; convert a tree without them")
    index = json.loads((game / "index.json").read_text(encoding="utf-8"))
    table = dict(index.get("pictures", {}).get("palettes", {}))
    docs, jobs = {}, []  # jobs: (tree path of the .bmp, the record to change, its key naming the file)
    for row in index["modules"]:
        doc = docs[row["tree"]] = json.loads((game / row["tree"] / "module.json").read_text(encoding="utf-8"))
        for entry in doc["entries"]:
            if entry["file"].lower().endswith(".bmp") and "picture" not in entry and entry["file"] not in doc.get("shared", {}):
                jobs.append((f"{row['tree']}/{entry['file']}", entry, "file", row["tree"]))
    for row in index["files"]:
        if row["tree"].lower().endswith(".bmp") and "picture" not in row and "storedAt" not in row:
            jobs.append((row["tree"], row, "tree", None))
    data = {path: (game / path).read_bytes() for path, *_ in jobs}
    jobs = [job for job in jobs if packs(data[job[0]])]
    restored = [(row, *restored_store((game / row["tree"]).read_bytes(), table, row["tree"]))
                for row in index["files"] if restored_rows(row["tree"])]
    # The help file's pictures the tree does not hold yet (help_bitmaps): stored as help/pictures/<name>.jxl.
    help_row = next((row for row in index["files"] if row["tree"].lower().endswith(".hlp")), None)
    known = {item["sha256"] for item in (help_row or {}).get("pictures", ())}
    helps = [(name, bitmap) for name, bitmap in help_bitmaps(game, index) if digest(bitmap) not in known and packs(bitmap)]
    packed = dict(zip((job[0] for job in jobs), pack([data[job[0]] for job in jobs] + [bitmap for _, bitmap in helps])))
    for name, bitmap in helps:
        recipe, jxl = pack([bitmap])[0]  # packed above: the same stream, from the cache
        target = f"{HELP_PICTURES}/{name}{SUFFIX}"
        put(game / target, jxl, set())
        items = [item for item in help_row.get("pictures", ()) if item["name"] != name]
        items.append({"name": name, "file": target, "size": len(bitmap), "sha256": digest(bitmap), "picture": compact(recipe, table)})
        help_row["pictures"] = sorted(items, key=lambda item: item["name"])
    restored_items = 0
    for row, stripped, items, files in restored:
        for path, jxl in files.items():
            put(game / path, jxl, set())
        if items:
            row["pictures"] = items
            put(game / row["tree"], stripped, set())
            restored_items += len(items)
    assets = {row["path"]: row for row in index["assets"]}
    changed = set()
    for path, record, key, tree in jobs:
        recipe, jxl = packed[path]
        put(game / stored_name(path), jxl, set())
        record[key] = stored_name(record[key])
        record["picture"] = compact(recipe, table)
        if tree is not None:
            assets[path].update(path=stored_name(path), size=len(jxl), sha256=digest(jxl))
            changed.add(tree)
    index["pictures"] = {"format": FORMAT, "palettes": dict(sorted(table.items()))}
    position = {row["tree"]: at for at, row in enumerate(index["modules"])}  # extract's order: by the new names
    index["assets"].sort(key=lambda row: (position[row["module"]], row["path"].removeprefix(row["module"] + "/").lower()))
    mark_same(index)
    for tree in sorted(changed):
        put(game / tree / "module.json", module_json(docs[tree]), set())
    for name, payload in write_index(index, registered_kinds()).items():
        put(game / name, payload, set())
    for path, *_ in jobs:
        (game / path).unlink()
    log(f"Stored {len(jobs)} bitmaps as JPEG XL ({len({digest(data[job[0]]) for job in jobs})} different pictures, "
        f"{sum(len(data[job[0]]) for job in jobs)} -> {sum(len(packed[job[0]][1]) for job in jobs)} bytes)"
        + (f" and {len(helps)} pictures of the help" if helps else "")
        + (f" and {restored_items} bitmaps of the restored rows" if restored_items else ""))
    return len(jobs) + len(helps) + restored_items
