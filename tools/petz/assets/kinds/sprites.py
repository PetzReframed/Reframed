"""Sprite resources (custom type SPR): the original .spr bytes as the source, with a PNG preview to look at.

An SPR resource holds named sequences of frames: the animations of toys, clothes, rooms, the Case and the program.
Each frame is run-length coded the way the game's frame drawing routine (43a970) reads it: encoding 1 = 8-bit palette
indices with transparent runs, 2 = 24-bit colours with transparent runs, 3 = 24-bit colours drawn at 1/3, 2/3 or full
opacity, 4 = 8-bit indices where index 253 is transparent, 5 = an empty frame. No common image format keeps that
coding (shared frames, run splits, unused bytes) byte for byte, so <NAME>.spr is the source and
<NAME>.preview.png - a contact sheet with one row per sequence, 8-bit frames in the game palette - is only for
looking: changing it changes nothing. A sheet shows every frame up to MAX_SHEET_PIXELS, else the first frame of
each sequence.

File names: the resource name, kept exactly (the game loads it as NAME.SPR). note["label"] is the display name the
module's toy table (RCDATA 1003) gives a "Sprite_<NAME>" record ("Candy Heart" for TREA_H1).
"""

from __future__ import annotations

import struct

from tools.petz.assets.kinds import stem
from tools.petz.assets.kinds._graphics import game_palette, label_for, png, prepare, sprite_labels  # noqa: F401 (hook)

KIND = "sprites"
TYPES = ("SPR",)
README = ("sprites/<NAME>.spr: sprite animations (SPR), the source, byte for byte. <NAME>.preview.png next to it is "
          "a contact sheet of the frames (one row per sequence) for looking only; it is never read back.")
MAX_SHEET_PIXELS = 1_000_000
MAX_SHEET_WIDTH = 2048
GAP = 2
_OPACITY = {0x40: 85, 0x80: 170, 0xC0: 255}


def sequences(data: bytes) -> list[dict]:
    """The sequences of an SPR resource as the game's loader (43b040) reads them: a count, offsets, then per
    sequence a name length byte, the name and a NUL (no NUL when the length is 0), bits per pixel, a frame count,
    24-byte frame records and the frame data."""
    try:
        count = struct.unpack_from("<I", data)[0]
        if not 0 < count <= len(data) // 4:
            raise ValueError(f"sequence count {count}")
        base, result = 4 + 4 * count, []
        for start in struct.unpack_from(f"<{count}I", data, 4):
            at = base + start
            length = data[at]
            name, at = data[at + 1:at + 1 + length], at + 1 + (length + 1 if length else 0)
            bits, frames = struct.unpack_from("<iI", data, at)
            if frames > (len(data) - at) // 24:
                raise ValueError(f"frame count {frames}")
            records = [struct.unpack_from("<hhhhHHIII", data, at + 8 + 24 * index) for index in range(frames)]
            at += 8 + 24 * frames
            size = struct.unpack_from("<i", data, at)[0]
            result.append({"name": name, "bits": bits, "frames": records, "payload": data[at + 4:at + 4 + max(size, 0)]})
        return result
    except (IndexError, struct.error) as exc:
        raise ValueError(f"truncated sprite: {exc}") from None


def frame_rgba(record: tuple, payload: bytes, palette: bytes) -> tuple[int, int, bytearray] | None:
    """(width, height, top-down RGBA) of one frame; None for an empty one."""
    _, _, _, _, height, width, offset, _, encoding = record
    if encoding == 5 or not width or not height:
        return None
    if encoding not in (1, 2, 3, 4):
        raise ValueError(f"frame encoding {encoding}")
    if offset + 4 > len(payload):
        raise ValueError("frame data lies past the sprite's end")
    limit = min(offset + struct.unpack_from("<I", payload, offset)[0], len(payload))
    at, pos, total, step = offset + 4, 0, width * height, 3 if encoding in (2, 3) else 1
    colours, alpha = bytearray(total * step), bytearray(total)
    while at < limit and pos < total:
        command = payload[at]
        at += 1
        if encoding == 3:
            run, opacity = command & 0x3F or 64, _OPACITY.get(command & 0xC0, 0)
        else:
            run, opacity = command & 0x7F or 128, 0 if command & 0x80 else 255
        count = min(run, total - pos)
        if encoding == 4 and command & 0x80:  # one index repeated; 253 draws nothing
            index = payload[at:at + 1]
            at += 1
            if index not in (b"", b"\xfd"):
                colours[pos:pos + count], alpha[pos:pos + count] = index * count, b"\xff" * count
        elif opacity:  # literal colours; skip runs (opacity 0) carry no data
            chunk = payload[at:at + count * step]
            at += run * step
            count = len(chunk) // step
            colours[pos * step:(pos + count) * step] = chunk[:count * step]
            alpha[pos:pos + count] = (bytes(0 if value == 0xFD else 255 for value in chunk[:count]) if encoding == 4
                                      else bytes([opacity]) * count)
        pos += count
    rgba = bytearray(total * 4)
    if step == 3:
        rgba[0::4], rgba[1::4], rgba[2::4] = colours[2::3], colours[1::3], colours[0::3]
    else:  # alpha is 0 or 255 here: masking with it clears the colour of transparent pixels
        mask = int.from_bytes(alpha, "little")
        rgba[0::4], rgba[1::4], rgba[2::4] = ((int.from_bytes(colours.translate(palette[channel::4]), "little") & mask)
                                              .to_bytes(total, "little") for channel in (2, 1, 0))
    rgba[3::4] = alpha
    return width, height, rgba


def sheet(data: bytes, palette: bytes) -> tuple[bytes, str]:
    """(PNG contact sheet, which frames it shows): every frame, one row per sequence; only the first frame of each
    sequence when all of them would exceed MAX_SHEET_PIXELS."""
    rows = [[(record, sequence["payload"]) for record in sequence["frames"] if record[4] and record[5]
             and record[8] != 5] for sequence in sequences(data)]
    for shown, chosen in (("all frames", rows), ("first frame of each sequence", [row[:1] for row in rows])):
        placed, width, height = [], 0, 0
        for row in (row for row in chosen if row):
            x, line = 0, 0
            for frame in row:
                frame_width, frame_height = frame[0][5], frame[0][4]
                if x and x + frame_width > MAX_SHEET_WIDTH:
                    height, x, line = height + line + GAP, 0, 0
                placed.append((x, height, frame))
                x, line = x + frame_width + GAP, max(line, frame_height)
                width = max(width, x - GAP)
            height += line + GAP
        height -= GAP
        if width * height <= MAX_SHEET_PIXELS:
            break
    if not placed:
        raise ValueError("the sprite has no frame to show")
    canvas = bytearray(width * height * 4)
    for x, y, (record, payload) in placed:
        frame_width, frame_height, rgba = frame_rgba(record, payload, palette)
        for row in range(frame_height):
            start = ((y + row) * width + x) * 4
            canvas[start:start + frame_width * 4] = rgba[row * frame_width * 4:(row + 1) * frame_width * 4]
    return png(width, height, bytes(canvas)), shown


def to_files(entries: list) -> dict:
    files, labels = {}, sprite_labels(entries)
    palette, source = game_palette(entries)
    for entry in entries:
        label, base = label_for(labels, entry), f"{KIND}/{stem(entry)}"
        entry.file, entry.note = base + ".spr", {"label": label} if label else {}
        files[entry.file] = entry.data
        try:
            preview, shown = sheet(entry.data, palette)
        except ValueError as exc:
            entry.note["preview"] = f"none: {exc}"
            continue
        files[base + ".preview.png"] = preview
        entry.note["preview"] = f"{base}.preview.png ({shown}, {source} palette)"
    return files


def from_files(files: dict, entries: list) -> dict:
    return {entry: files[entry.file] for entry in entries}
