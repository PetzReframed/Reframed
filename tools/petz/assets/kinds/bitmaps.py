"""Bitmaps as .bmp files: Windows bitmap resources (RT_BITMAP) and the game's own BMP resources.

An RT_BITMAP resource is a packed DIB (header, colour table, pixels); its .bmp is the same bytes behind the 14-byte
BITMAPFILEHEADER, so any image viewer opens it, and from_files takes that header off again (a .bmp an editor saved
works too while it keeps a Windows bitmap header: the pixels are read from bfOffBits). A BMP resource (custom type:
room backgrounds and room icons, coat and clothing textures, breed pictures, logos, the program's PALETTE) already is
a complete .bmp file and is stored as it is. A resource that is not what its type promises stays raw (<stem>.raw) and
its note says why; no bitmap of the game needs that.

File names: a BMP resource keeps its name (the game loads it as NAME.BMP); an RT_BITMAP its id, plus the caption of
the dialog that shows it when exactly one dialog does ("2010 Enter Dogz 5 Serial Number and User Name.bmp").
"""

from __future__ import annotations

import struct

from tools.petz.assets.kinds import stem
from tools.petz.assets.kinds._graphics import RT_BITMAP, SS_BITMAP, bmp_dib, dialog_labels, file_header, keep_raw, \
    label_for, pixels_offset

KIND = "bitmaps"
TYPES = (RT_BITMAP, "BMP")
README = ("bitmaps/<NAME>.jxl, <id>[ <dialog caption>].jxl: bitmaps, each stored as a JPEG XL picture that rebuilds its "
          ".bmp file. A BMP resource is that .bmp; an RT_BITMAP resource is the .bmp without the 14-byte file header.")


def _problem(entry) -> str | None:
    """Why a resource does not convert to a .bmp; None when it does."""
    data = entry.data
    if entry.type == RT_BITMAP:
        offset = pixels_offset(data)
        return "not a packed DIB with a Windows bitmap header" if offset is None or offset > len(data) else None
    if data[:2] != b"BM" or len(data) < 26 or pixels_offset(data[14:]) is None:
        return "not a .bmp file with a Windows bitmap header"
    return "bitmap pixels start past the end of the file" if struct.unpack_from("<I", data, 10)[0] > len(data) else None


def to_files(entries: list) -> dict:
    files, labels = {}, dialog_labels(entries, SS_BITMAP)
    for entry in entries:
        problem = _problem(entry)
        if problem:
            keep_raw(entry, files, KIND, problem)
            continue
        label = label_for(labels, entry) if entry.type == RT_BITMAP else None
        entry.file = f"{KIND}/{stem(entry, label)}.bmp"
        entry.note = {"label": label} if label else {}
        files[entry.file] = file_header(entry.data) + entry.data if entry.type == RT_BITMAP else entry.data
    return files


def from_files(files: dict, entries: list) -> dict:
    return {entry: bmp_dib(files[entry.file]) if entry.type == RT_BITMAP and "raw" not in entry.note
            else files[entry.file] for entry in entries}
