"""Cursor groups (RT_GROUP_CURSOR with their RT_CURSOR images) as .cur files.

An RT_CURSOR resource is the hotspot (two 16-bit values) and the cursor's DIB; in a .cur file the hotspot moves into
the image's directory entry and the DIB follows unchanged, so any image viewer or cursor editor opens it. The group
entry (width, double height, planes, bits, size, id) comes back from the DIB, the group's note keeps the image ids in
order and an image's note says which image of the .cur it is. A group or image that does not rebuild exactly stays
raw (<id>.group.raw, <id>.image.raw). No module of the game has animated cursors (RT_ANICURSOR). File names: the
group id.
"""

from __future__ import annotations

import struct

from tools.petz.assets.kinds._graphics import RT_CURSOR, RT_GROUP_CURSOR, dib_size, groups_from_files, groups_to_files

KIND = "cursors"
TYPES = (RT_GROUP_CURSOR, RT_CURSOR)
README = ("cursors/<id>.cur: mouse cursors (RT_GROUP_CURSOR with their RT_CURSOR images); the .cur holds each image's "
          "hotspot and its bitmap unchanged.")
_TYPES = (RT_GROUP_CURSOR, RT_CURSOR, 2)


def _to_file(record: bytes, image: bytes) -> tuple[bytes, bytes]:
    """RT_CURSOR (hotspot, DIB) -> .cur entry (width, height, colours, 0, hotspot x, hotspot y, size) and the DIB."""
    width, height, _, bits = dib_size(image[4:])
    colours = 1 << bits if bits < 8 else 0
    return struct.pack("<BBBB", width & 255, height // 2 & 255, colours & 255, 0) + image[:4] \
        + struct.pack("<I", len(image) - 4), image[4:]


def _from_file(record: bytes, image: bytes, ident: int) -> tuple[bytes, bytes]:
    width, height, planes, bits = dib_size(image)
    return struct.pack("<HHHHIH", width, height, planes, bits, len(image) + 4, ident), record[4:8] + image


def to_files(entries: list) -> dict:
    return groups_to_files(entries, KIND, "cur", _TYPES, _to_file, _from_file, {})


def from_files(files: dict, entries: list) -> dict:
    return groups_from_files(files, entries, _TYPES, _from_file)
