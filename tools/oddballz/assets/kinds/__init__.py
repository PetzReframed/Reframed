"""The kinds of Oddballz resources: resource bytes <-> named files inside a module folder.

The interface is that of tools.petz.assets.kinds (KIND, TYPES, to_files, from_files, optional prepare and README), and
the kinds whose files are the same in both games are Petz 5's own modules. A kind here is given each resource at its
true length: true_sizes() takes the 512-byte padding of NE resources off first, by each format's own length.
"""

from __future__ import annotations

import struct

from server.oddballz import ballz, ne, scp, tables, win16
from tools.petz.assets.kinds import RAW, animations, cursors, lnz, scripts, state_names
from tools.petz.assets.kinds._graphics import pixels_offset
from tools.petz.assets.kinds.filmstrips import blocks
from tools.oddballz.assets.kinds import bitmaps, dialogs, filmstrips, icons, menus, names, palettes, sounds, strings, \
    text, version

KINDS = (sounds, strings, dialogs, menus, version, names, state_names, text, lnz, scripts, animations, palettes,
         bitmaps, icons, cursors, filmstrips)
BY_NAME = {kind.KIND: kind for kind in KINDS} | {RAW.KIND: RAW}
assert len(BY_NAME) == len(KINDS) + 1 and len({kind for module in KINDS for kind in module.TYPES}) \
    == sum(len(module.TYPES) for module in KINDS), "two Oddballz kinds share a name or a resource type"

RT_CURSOR, RT_BITMAP, RT_ICON, RT_MENU, RT_DIALOG, RT_STRING, RT_GROUP_CURSOR, RT_GROUP_ICON, RT_VERSION = \
    1, 2, 3, 4, 5, 6, 12, 14, 16


def _riff(data: bytes) -> int:
    if data[:4] != b"RIFF":
        raise ValueError("not a RIFF file")
    return 8 + struct.unpack_from("<I", data, 4)[0]


def _bmp(data: bytes) -> int:
    if data[:2] != b"BM":
        raise ValueError("not a .bmp file")
    return struct.unpack_from("<I", data, 2)[0]


def _dib(data: bytes) -> int:
    start = pixels_offset(data)
    if start is None or struct.unpack_from("<I", data)[0] < 40:
        raise ValueError("not a packed DIB")
    width, height, _, bits, compression, image = struct.unpack_from("<iiHHII", data, 4)
    return start + (image if compression else (width * bits + 31) // 32 * 4 * abs(height))


def _group(data: bytes) -> int:
    return 6 + 14 * struct.unpack_from("<H", data, 4)[0]


_SIZES = {
    "WAV": _riff, "BMP": _bmp, RT_BITMAP: _dib, "BHD": ballz.header_size, "BDT": ballz.frames_size,
    "SCP": lambda data: scp.read(data)["size"], "PALT": tables.palette_size, "STBL": tables.state_names_size,
    "FLH": lambda data: 12 + 40 * struct.unpack_from("<H", data, 4)[0],
    RT_STRING: lambda data: win16.strings(data)[1], RT_DIALOG: lambda data: win16.dialog(data)[1],
    RT_MENU: lambda data: win16.menu(data)[1], RT_VERSION: lambda data: win16.version(data)[1],
    ne.RT_NAMETABLE: lambda data: len(ne.nametable_bytes(ne.nametable(data))),
    RT_GROUP_CURSOR: _group, RT_GROUP_ICON: _group,
    **{kind: tables.text_size for kind in text.TYPES + lnz.TYPES},
}


def true_sizes(resources: list) -> list:
    """The true length of each (type, name, padded bytes) of one module, in order. A resource whose format gives no
    length keeps its padded length."""
    headers = {name: data for kind, name, data in resources if kind == "FLH"}
    images = {}  # (image type, id) -> the size its group records
    for kind, name, data in resources:
        if kind in (RT_GROUP_CURSOR, RT_GROUP_ICON) and len(data) >= 6:
            for index in range(min(struct.unpack_from("<H", data, 4)[0], (len(data) - 6) // 14)):
                size, ident = struct.unpack_from("<IH", data, 14 + 14 * index)
                images[(RT_CURSOR if kind == RT_GROUP_CURSOR else RT_ICON, ident)] = size
    sizes = []
    for kind, name, data in resources:
        try:
            if kind == "FLM":
                size = sum(stride * rows for stride, rows in blocks(headers[name][:_SIZES["FLH"](headers[name])]))
            elif kind in (RT_CURSOR, RT_ICON):
                size = images[(kind, name)]
            else:
                size = _SIZES[kind](data)
        except (KeyError, ValueError, struct.error, IndexError):
            size = len(data)
        sizes.append(min(size, len(data)))
    return sizes


def kind_for(kind: int | str):
    """The kind that claims a resource type, else the raw fallback (data/<TYPE>/<name>.bin)."""
    for module in KINDS:
        if kind in module.TYPES:
            return module
    return RAW
