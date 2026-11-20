"""to_files/from_files shared by the kinds whose resources are already usable files (text, LNZ, scripts, ...).

Each resource is written byte for byte as <folder>/<name><extension>: the game looks these resources up as
"NAME.EXT" files (XMemory::XFindNamedResource splits the extension off as the resource type), so the file carries
the game's own name. Line endings and every other byte stay exactly as shipped.
"""

from __future__ import annotations

from tools.petz.assets.kinds import stem


def to_files(folder: str, extensions: dict, entries: list) -> dict:
    files = {}
    for entry in entries:
        entry.file = f"{folder}/{stem(entry)}{extensions[entry.type]}"
        files[entry.file] = entry.data
    return files


def from_files(files: dict, entries: list) -> dict:
    return {entry: files[entry.file] for entry in entries}
