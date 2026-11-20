"""ACT resources as .act files, byte for byte: Adobe colour tables (256 RGB triples) that Photoshop and GIMP load as
palettes. The game has two, TEXTURE and TEXTURE2 in Petz 5 Rez.dll. A resource that is not 768 or 772 bytes long (the
two forms of the format) stays raw (<NAME>.raw) and its note says why.
"""

from __future__ import annotations

from tools.petz.assets.kinds import stem
from tools.petz.assets.kinds._graphics import keep_raw

KIND = "palettes"
TYPES = ("ACT",)
README = "palettes/<NAME>.act: Adobe colour tables (ACT), byte for byte."


def to_files(entries: list) -> dict:
    files = {}
    for entry in entries:
        if len(entry.data) not in (768, 772):
            keep_raw(entry, files, KIND, f"{len(entry.data)} bytes, not an Adobe colour table (768 or 772)")
            continue
        entry.file, entry.note = f"{KIND}/{stem(entry)}.act", {}
        files[entry.file] = entry.data
    return files


def from_files(files: dict, entries: list) -> dict:
    return {entry: files[entry.file] for entry in entries}
