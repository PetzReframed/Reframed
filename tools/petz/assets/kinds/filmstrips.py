"""Legacy filmstrips (custom types FLH and FLM, in the Petz 4-era downloaded toys and clothes): a frame table and a
.bmp sheet of the frames.

FLH is the frame table (version 101: frame rectangles, sequence names, flags, data offsets), kept byte for byte as
<NAME>.flh. FLM holds the frames' 8-bit pixels without a palette: rows bottom-up and padded to four bytes, index 253
transparent, identical frames sharing their data. It becomes <NAME>.bmp, an 8-bit bitmap in the game palette with the
distinct frames stacked top to bottom in data order; each band is as wide as its frame's padded rows (the padding
shows as a narrow column at the frame's right) and index 253 fills it to the sheet's width. The sheet's pixel rows
are the FLM bytes, cut by the .flh frame table, so the conversion is exact both ways: edit pixels, not the sheet's
size or the .flh. A filmstrip that does not convert exactly stays raw (<NAME>.raw) and its note says why.

File names: the resource name, kept exactly. note["label"] is the display name the module's toy table (RCDATA 1003)
gives a "Sprite_<NAME>" record.
"""

from __future__ import annotations

import struct

from tools.petz.assets.kinds import stem
from tools.petz.assets.kinds._graphics import bmp_dib, dib_size, file_header, game_palette, keep_raw, label_for, \
    pixels_offset, prepare, sprite_labels  # noqa: F401 (prepare: the kind hook)

KIND = "filmstrips"
TYPES = ("FLH", "FLM")
README = ("filmstrips/<NAME>.flh + <NAME>.jxl: legacy filmstrips (FLH frame table, byte for byte; FLM frames as an "
          "8-bit sheet, frames stacked top to bottom, stored as a JPEG XL picture and cut back into FLM by the .flh).")
TRANSPARENT = 0xFD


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
            entry.file, entry.note = f"{KIND}/{stem(entry)}.flh", {"label": label} if label else {}
            files[entry.file] = entry.data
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
    return {entry: files[entry.file] if entry.type == "FLH" or "raw" in entry.note
            else frames(blocks(files[entry.note["frames"]]), files[entry.file]) for entry in entries}
