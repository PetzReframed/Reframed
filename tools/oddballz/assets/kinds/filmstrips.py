"""Filmstrips (custom types FLH and FLM): a frame table and a sheet of the frames, as tools.petz.assets.kinds.filmstrips
makes them for Petz 5's legacy toys (version 101 in both games).

<NAME>.flh is the frame table, byte for byte. The FLM frames become <NAME>.bmp, an 8-bit sheet with the distinct
frames stacked top to bottom, which the tree stores as a JPEG XL picture; the build cuts it back into FLM with the
frame table. The sheet's colours are the program's 256-colour palette (PALT 10256 of ODDBALLZ.WAD); they change how
the sheet looks, never the rebuilt bytes. A filmstrip that does not convert exactly stays raw.
"""

from __future__ import annotations

from tools.petz.assets.kinds import stem
from tools.petz.assets.kinds._graphics import keep_raw
from tools.petz.assets.kinds.filmstrips import blocks, frames, sheet

KIND = "filmstrips"
TYPES = ("FLH", "FLM")
README = ("filmstrips/<NAME>.flh + <NAME>.jxl: filmstrips (FLH frame table, byte for byte; FLM frames as an 8-bit "
          "sheet, frames stacked top to bottom, stored as a JPEG XL picture and cut back into FLM by the .flh).")
_GREY = bytes(value for index in range(256) for value in (index, index, index, 0))
_palette = _GREY


def prepare(entries: list) -> None:
    """Kind hook: take the sheets' colours from the program's 256-colour PALT (a grey ramp without one)."""
    global _palette
    _palette = _GREY
    for entry in entries:
        if entry.type == "PALT" and entry.data and len(entry.data) == 768:
            _palette = b"".join(bytes((entry.data[at + 2], entry.data[at + 1], entry.data[at], 0))
                                for at in range(0, 768, 3))
            return


def to_files(entries: list) -> dict:
    files, headers = {}, {}
    for entry in entries:
        if entry.type == "FLH":
            entry.file, entry.note = f"{KIND}/{stem(entry)}.flh", {}
            files[entry.file] = entry.data
            headers[entry.name] = entry
    for entry in (entry for entry in entries if entry.type == "FLM"):
        header = headers.get(entry.name)
        try:
            if header is None:
                raise ValueError("no FLH frame table of the same name")
            table = blocks(header.data)
            picture = sheet(table, entry.data, _palette)
            if frames(table, picture) != entry.data:
                raise ValueError("does not rebuild exactly from the sheet")
        except ValueError as error:
            keep_raw(entry, files, KIND, str(error))
            continue
        entry.file, entry.note = f"{KIND}/{stem(entry)}.bmp", {"frames": header.file}
        files[entry.file] = picture
    return files


def from_files(files: dict, entries: list) -> dict:
    return {entry: files[entry.file] if entry.type == "FLH" or "raw" in entry.note
            else frames(blocks(files[entry.note["frames"]]), files[entry.file]) for entry in entries}
