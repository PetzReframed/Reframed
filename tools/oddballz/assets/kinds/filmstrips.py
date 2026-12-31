"""Filmstrips (custom types FLH and FLM): a structured JSON frame table and a sheet of the frames, sharing the version
101 codec of tools.petz.assets.kinds.filmstrips.

<NAME>.json is the version-101 FLH frame table as structured JSON. The FLM frames become <NAME>.bmp, an 8-bit sheet
with the distinct frames stacked top to bottom, which the tree stores as a JPEG XL picture; the build reconstructs the
binary FLH and cuts the sheet back into FLM. The sheet's colours are the program's 256-colour palette (PALT 10256 of
ODDBALLZ.WAD); they change how the sheet looks, never the rebuilt bytes. A filmstrip that does not convert exactly
stays raw.
"""

from __future__ import annotations

import json
import struct

from tools.petz.assets.kinds import stem
from tools.petz.assets.kinds._graphics import keep_raw
from tools.petz.assets.kinds.filmstrips import blocks, decode_flh, dump_flh, encode_flh, flh_bytes_from_file, frames, sheet

KIND = "filmstrips"
TYPES = ("FLH", "FLM")
README = (
    "| `filmstrips/<NAME>.json`, `<NAME>.jxl` | Structured FLH frame table (`reframed-flh-v1`) and an 8-bit JPEG XL "
    "sheet of FLM frames stacked vertically. The build reconstructs the binary FLH and FLM bytes. |"
)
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
            try:
                text = dump_flh(decode_flh(entry.data))
                if encode_flh(json.loads(text)) != entry.data:
                    raise ValueError("JSON frame table does not rebuild the exact FLH bytes")
                entry.file, entry.note = f"{KIND}/{stem(entry)}.json", {}
                files[entry.file] = text
            except (ValueError, struct.error) as error:
                keep_raw(entry, files, KIND, str(error))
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
