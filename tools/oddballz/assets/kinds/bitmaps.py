"""Bitmaps as .bmp files (which the tree stores as JPEG XL pictures): RT_BITMAP resources and BMP resources.

As tools.petz.assets.kinds.bitmaps, without its dialog labels (they read 32-bit dialog templates): an RT_BITMAP resource
is a packed DIB and becomes <id>.bmp behind a 14-byte file header; a BMP resource already is a .bmp file and keeps
its name. A resource that is not what its type promises stays raw.
"""

from __future__ import annotations

from tools.petz.assets.kinds import stem
from tools.petz.assets.kinds._graphics import RT_BITMAP, bmp_dib, file_header, keep_raw
from tools.petz.assets.kinds.bitmaps import _problem

KIND = "bitmaps"
TYPES = (RT_BITMAP, "BMP")
README = ("bitmaps/<NAME>.jxl, <id>.jxl: bitmaps, each stored as a JPEG XL picture that rebuilds its .bmp file. A BMP "
          "resource is that .bmp; an RT_BITMAP resource is the .bmp without the 14-byte file header.")


def to_files(entries: list) -> dict:
    files = {}
    for entry in entries:
        problem = _problem(entry)
        if problem:
            keep_raw(entry, files, KIND, problem)
            continue
        entry.file, entry.note = f"{KIND}/{stem(entry)}.bmp", {}
        files[entry.file] = file_header(entry.data) + entry.data if entry.type == RT_BITMAP else entry.data
    return files


def from_files(files: dict, entries: list) -> dict:
    return {entry: bmp_dib(files[entry.file]) if entry.type == RT_BITMAP and "raw" not in entry.note
            else files[entry.file] for entry in entries}
