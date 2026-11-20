"""BHD and BDT resources of Oddballz: the ballz animations, format version 11.

The design is the one Petz 5 reads (server/petz/assets.py: version 15), in an older layout. A BHD is a fixed 3,830-byte
header and the table of frame offsets; the BDT resources named after it (ODD0, ODD1, ...) hold one animation's
frames each. A frame gives every ball a position only (6 bytes: x, y, z); Petz 5's 10-byte ball entries add a
rotation. What the words marked "unknown" mean has not been read from the program.

BHD header (little-endian 16-bit words):
  0 offset of the frame table (3830)    2 frame header size (14)    4 version (11)    6 ball count
  8 number of frames in all animations  10 six signed words: the bounds of all frames (minimum x, y, z, maximum x, y, z)
  22 three words, zero in every file     28 ball sizes, 350 slots
  728 a second word per ball, 350 slots (4 for every ball of every file; unknown)
  1428 animation count                  1430 the frame number each animation ends at, 1,200 slots
The slots past the counts are not part of the data (two of the four files hold stray bytes there).
Frame table: one 32-bit offset per frame into its animation's BDT.

BDT: 0 its length (32 bits)  4 version (11)  6 a NUL-ended text  then the frames. A frame is six signed words
(its bounds), one word (0, 1 or 2 in the game's files; unknown), x, y, z per ball, then a count of size changes and that many
(ball, change) pairs. Frames lie one after another without gaps.
"""

from __future__ import annotations

import struct

VERSION = 11
HEADER_SIZE, FRAME_HEADER = 3830, 14
SIZES_AT, SECOND_AT, COUNT_AT, ENDS_AT = 28, 728, 1428, 1430
MAX_BALLS, MAX_ANIMATIONS = 350, 1200


class BallzError(ValueError):
    """Not version 11 ballz animation data, or damaged."""


def header(data: bytes) -> dict:
    """A BHD resource: ball sizes and, per animation, the offsets of its frames in its BDT. Bytes after the frame
    table (resource padding) are ignored."""
    if len(data) < HEADER_SIZE:
        raise BallzError("BHD is shorter than its header")
    table, frame_header, version, balls, frames = struct.unpack_from("<5H", data, 0)
    if version != VERSION or table != HEADER_SIZE or frame_header != FRAME_HEADER:
        raise BallzError(f"unsupported BHD: version {version}, frame table at {table}, frame header {frame_header}")
    animations, = struct.unpack_from("<H", data, COUNT_AT)
    if not 1 <= balls <= MAX_BALLS or not 1 <= animations <= MAX_ANIMATIONS:
        raise BallzError("BHD ball or animation count is out of range")
    if table + 4 * frames > len(data):
        raise BallzError("BHD frame table is truncated")
    ends = struct.unpack_from(f"<{animations}H", data, ENDS_AT)
    offsets = struct.unpack_from(f"<{frames}I", data, table)
    found, previous = [], 0
    for end in ends:
        if end < previous or end > frames:
            raise BallzError("BHD animation ends are not in order")
        found.append(list(offsets[previous:end]))
        previous = end
    if previous != frames:
        raise BallzError("BHD animations do not cover its frames")
    return {"version": version, "balls": balls, "frames": frames, "bounds": list(struct.unpack_from("<6h", data, 10)),
            "sizes": list(struct.unpack_from(f"<{balls}H", data, SIZES_AT)),
            "second": list(struct.unpack_from(f"<{balls}H", data, SECOND_AT)), "animations": found}


def header_size(data: bytes) -> int:
    """The true length of a BHD resource: its header and frame table."""
    if len(data) < 10:
        raise BallzError("BHD is truncated")
    table, _, _, _, frames = struct.unpack_from("<5H", data, 0)
    return table + 4 * frames


def frames_size(data: bytes) -> int:
    """The true length of a BDT resource (its first field)."""
    if len(data) < 6:
        raise BallzError("BDT is truncated")
    return struct.unpack_from("<I", data, 0)[0]


def frames(data: bytes, offsets: list, balls: int) -> dict:
    """A BDT resource cut by the frame offsets its BHD gives: {"text", "frames": [{"bounds", "word", "balls":
    [[x, y, z], ...], "sizeChanges": [[ball, change], ...]}]}. data is the resource at its true length; the frames
    must fill it from the end of the text without gaps."""
    if len(data) < 7:
        raise BallzError("BDT is truncated")
    length, version = struct.unpack_from("<IH", data, 0)
    if version != VERSION or length != len(data):
        raise BallzError("unsupported or truncated BDT")
    if not 1 <= balls <= MAX_BALLS:
        raise BallzError("ball count is out of range")
    end_of_text = data.find(b"\0", 6)
    if end_of_text < 0:
        raise BallzError("BDT text is not closed")
    found, at = [], end_of_text + 1
    for offset in offsets:
        if offset != at:
            raise BallzError("BDT frames do not follow one another")
        rows_at = offset + FRAME_HEADER + 6 * balls
        if rows_at + 2 > length:
            raise BallzError("BDT frame runs past the end")
        rows, = struct.unpack_from("<h", data, rows_at)
        if not 0 <= rows <= balls or rows_at + 2 + 4 * rows > length:
            raise BallzError("BDT frame has an invalid size-change count")
        values = struct.unpack_from(f"<7h{3 * balls}h", data, offset)
        changes = struct.unpack_from(f"<{2 * rows}h", data, rows_at + 2)
        if any(not 0 <= ball < balls for ball in changes[0::2]):
            raise BallzError("BDT size change names no ball")
        found.append({"bounds": list(values[:6]), "word": values[6],
                      "balls": [list(values[7 + 3 * ball:10 + 3 * ball]) for ball in range(balls)],
                      "sizeChanges": [list(changes[2 * row:2 * row + 2]) for row in range(rows)]})
        at = rows_at + 2 + 4 * rows
    if at != length:
        raise BallzError("BDT has bytes after its last frame")
    return {"text": data[6:end_of_text].decode("cp1252"), "frames": found}
