"""Legacy filmstrips (custom types FLH and FLM): a JSON frame table and a .bmp/.jxl sheet of the frames.

FLH is the version-101 frame table (frame rectangles, origin/registration words, sequence names, flags and FLM data
offsets), converted to human- and machine-editable JSON as filmstrips/<NAME>.json. FLM holds the frames' 8-bit pixels
without a palette: rows bottom-up and padded to four bytes, index 253 transparent, identical frames sharing their
data. It becomes <NAME>.bmp (stored in the tree as <NAME>.jxl), an 8-bit bitmap in the game palette with the distinct
frames stacked top to bottom in data order. A frame table or filmstrip that does not convert and rebuild byte for byte
stays raw (<NAME>.raw) and its note says why.

File names: the resource name, kept exactly. note["label"] is the display name the module's toy table (RCDATA 1003)
gives a "Sprite_<NAME>" record.
"""

from __future__ import annotations

import json
import struct

from tools.petz.assets.kinds import stem
from tools.petz.assets.kinds._graphics import bmp_dib, dib_size, file_header, game_palette, keep_raw, label_for, \
    pixels_offset, prepare, sprite_labels  # noqa: F401 (prepare: the kind hook)

KIND = "filmstrips"
TYPES = ("FLH", "FLM")
README = (
    "| `filmstrips/<NAME>.json`, `<NAME>.jxl` | Structured FLH frame table (`reframed-flh-v1`) and an 8-bit JPEG XL "
    "sheet of FLM frames stacked vertically. The build reconstructs the binary FLH and FLM bytes. |"
)
FORMAT = "reframed-flh-v1"
TRANSPARENT = 0xFD


def decode_flh(header: bytes) -> dict:
    """Decode a version-101 FLH binary frame table into a structured JSON dict."""
    if len(header) < 12 or struct.unpack_from("<I", header, 0)[0] != 101:
        raise ValueError("not a version 101 filmstrip frame table")
    count, w0, w1, w2 = struct.unpack_from("<4H", header, 4)
    if len(header) != 12 + 40 * count:
        raise ValueError(f"frame table is {len(header)} bytes, not 12 + 40 x {count}")
    frame_rows = []
    for index in range(count):
        at = 12 + 40 * index
        left, top, right, bottom, ox0, oy0, ox1, oy1 = struct.unpack_from("<8h", header, at)
        raw_name = header[at + 16:at + 32]
        nul = raw_name.find(0)
        if nul >= 0:
            if any(raw_name[nul:]):
                raise ValueError(f"frame {index} name field has non-zero bytes after NUL")
            name_bytes = raw_name[:nul]
        else:
            name_bytes = raw_name
        try:
            name = name_bytes.decode("ascii")
        except UnicodeDecodeError as exc:
            raise ValueError(f"frame {index} name is not ASCII") from exc
        flags, offset = struct.unpack_from("<II", header, at + 32)
        frame_rows.append({
            "name": name,
            "bounds": [left, top, right, bottom],
            "origin": [ox0, oy0, ox1, oy1],
            "flags": flags,
            "offset": offset,
        })
    return {
        "format": FORMAT,
        "version": 101,
        "headerWords": [w0, w1, w2],
        "frames": frame_rows,
    }


def encode_flh(doc: dict) -> bytes:
    """Encode a reframed-flh-v1 JSON dict back into its exact binary version-101 FLH bytes."""
    if not isinstance(doc, dict) or doc.get("format") != FORMAT or doc.get("version") != 101:
        raise ValueError("not a reframed-flh-v1 frame table")
    hwords = doc.get("headerWords")
    frame_rows = doc.get("frames")
    if (not isinstance(hwords, list) or len(hwords) != 3
            or not isinstance(frame_rows, list) or len(frame_rows) > 0xFFFF):
        raise ValueError("invalid FLH headerWords or frames array")
    out = bytearray(12 + 40 * len(frame_rows))
    struct.pack_into("<I4H", out, 0, 101, len(frame_rows), int(hwords[0]), int(hwords[1]), int(hwords[2]))
    for index, row in enumerate(frame_rows):
        if not isinstance(row, dict):
            raise ValueError(f"frame {index} is not an object")
        name = row.get("name", "")
        bounds = row.get("bounds")
        origin = row.get("origin", [0, 0, 0, 0])
        if (not isinstance(name, str) or len(name) > 16 or "\x00" in name
                or not isinstance(bounds, list) or len(bounds) != 4
                or not isinstance(origin, list) or len(origin) != 4):
            raise ValueError(f"invalid fields on frame {index}")
        raw_name = name.encode("ascii")
        at = 12 + 40 * index
        struct.pack_into(
            "<8h16sII",
            out,
            at,
            int(bounds[0]), int(bounds[1]), int(bounds[2]), int(bounds[3]),
            int(origin[0]), int(origin[1]), int(origin[2]), int(origin[3]),
            raw_name.ljust(16, b"\x00"),
            int(row.get("flags", 0)),
            int(row.get("offset", 0)),
        )
    return bytes(out)


def dump_flh(doc: dict) -> bytes:
    """Format an FLH JSON document compactly with one readable line per frame."""
    lines = [
        "{",
        f'  "format": {json.dumps(doc["format"])},',
        f'  "version": {json.dumps(doc["version"])},',
        f'  "headerWords": {json.dumps(doc["headerWords"])},',
    ]
    rows = doc["frames"]
    if not rows:
        lines.append('  "frames": []')
    else:
        lines.append('  "frames": [')
        lines.append(",\n".join("    " + json.dumps(row, ensure_ascii=False) for row in rows))
        lines.append("  ]")
    lines.append("}\n")
    return "\n".join(lines).encode("utf-8")


def flh_bytes_from_file(path: str, raw: bytes) -> bytes:
    return encode_flh(json.loads(raw)) if path.endswith(".json") else raw


def blocks(header: bytes) -> list[tuple[int, int]]:
    """(row bytes, rows) of each distinct frame data block, in data order, from a version 101 frame table."""
    if len(header) < 12 or struct.unpack_from("<I", header)[0] != 101:
        raise ValueError("not a version 101 filmstrip frame table")
    count = struct.unpack_from("<H", header, 4)[0]
    if len(header) != 12 + 40 * count:
        raise ValueError(f"frame table is {len(header)} bytes, not 12 + 40 x {count}")
    found = {}
    for index in range(count):
        left, top, right, bottom = struct.unpack_from("<4h", header, 12 + 40 * index)
        offset = struct.unpack_from("<I", header, 48 + 40 * index)[0]
        if right < left or bottom < top:
            raise ValueError(f"frame {index} has a negative size")
        if right > left and bottom > top:
            found.setdefault(offset, ((right - left + 3) & ~3, bottom - top))
    result, at = [], 0
    for offset in sorted(found):
        if offset != at:
            raise ValueError("frame data has gaps or overlaps")
        result.append(found[offset])
        at += found[offset][0] * found[offset][1]
    if not result:
        raise ValueError("no frame has pixels")
    return result


def sheet(table: list, pixels: bytes, palette: bytes) -> bytes:
    """The 8-bit .bmp sheet of an FLM's frames (palette: 256 RGBQUADs)."""
    if sum(stride * rows for stride, rows in table) != len(pixels):
        raise ValueError("frame table does not cover the frame data exactly")
    width, bands, at = max(stride for stride, _ in table), [], 0
    for stride, rows in table:
        filler = bytes([TRANSPARENT]) * (width - stride)
        bands.append(b"".join(pixels[at + row * stride:at + (row + 1) * stride] + filler for row in range(rows)))
        at += stride * rows
    data = b"".join(reversed(bands))  # bitmap rows run bottom-up: the last band first, the first frame on top
    dib = struct.pack("<IiiHHIIiiII", 40, width, len(data) // width, 1, 8, 0, len(data), 0, 0, 0, 0) + palette + data
    return file_header(dib) + dib


def frames(table: list, bmp: bytes) -> bytes:
    """The FLM bytes in a sheet: the exact inverse of sheet()."""
    dib = bmp_dib(bmp)
    width, height, _, bits = dib_size(dib)
    if (width, height, bits) != (max(stride for stride, _ in table), sum(rows for _, rows in table), 8) \
            or struct.unpack_from("<I", dib, 16)[0] != 0:
        raise ValueError("sheet is not the uncompressed 8-bit size its frame table needs")
    data, row, bands = dib[pixels_offset(dib):], 0, []
    if len(data) < width * height:
        raise ValueError("sheet pixels are truncated")
    for stride, rows in reversed(table):
        bands.append(b"".join(data[(row + line) * width:(row + line) * width + stride] for line in range(rows)))
        row += rows
    return b"".join(reversed(bands))


def to_files(entries: list) -> dict:
    files, labels = {}, sprite_labels(entries)
    palette, source = game_palette(entries)
    headers = {}
    for entry in entries:
        if entry.type == "FLH":
            label = label_for(labels, entry)
            try:
                text = dump_flh(decode_flh(entry.data))
                if encode_flh(json.loads(text)) != entry.data:
                    raise ValueError("JSON frame table does not rebuild the exact FLH bytes")
                entry.file = f"{KIND}/{stem(entry)}.json"
                entry.note = {"label": label} if label else {}
                files[entry.file] = text
            except (ValueError, struct.error) as exc:
                keep_raw(entry, files, KIND, str(exc))
                if label:
                    entry.note["label"] = label
            headers[(entry.name, entry.language)] = entry
    for entry in (entry for entry in entries if entry.type == "FLM"):
        header = headers.get((entry.name, entry.language))
        try:
            if header is None:
                raise ValueError("no FLH frame table of the same name")
            table = blocks(header.data)
            picture = sheet(table, entry.data, palette)
            if frames(table, picture) != entry.data:
                raise ValueError("does not rebuild exactly from the sheet")
        except ValueError as exc:
            keep_raw(entry, files, KIND, str(exc))
            continue
        label = label_for(labels, entry)
        entry.file = f"{KIND}/{stem(entry)}.bmp"
        entry.note = {"frames": header.file, "palette": source} | ({"label": label} if label else {})
        files[entry.file] = picture
    return files


def from_files(files: dict, entries: list) -> dict:
    out = {}
    for entry in entries:
        if entry.type == "FLH":
            out[entry] = files[entry.file] if "raw" in entry.note else flh_bytes_from_file(entry.file, files[entry.file])
        elif "raw" in entry.note:
            out[entry] = files[entry.file]
        else:
            header_path = entry.note["frames"]
            out[entry] = frames(blocks(flh_bytes_from_file(header_path, files[header_path])), files[entry.file])
    return out
