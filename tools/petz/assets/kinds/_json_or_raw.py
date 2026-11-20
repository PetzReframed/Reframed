"""to_files/from_files shared by the template kinds (dialogs, menus, accelerators, version info).

Each resource becomes <folder>/<stem>.json when its JSON rebuilds the same bytes; otherwise it keeps its original
bytes as <folder>/<stem>.raw and the entry's note says why ({"raw": reason}).
"""

from __future__ import annotations

import json
import struct

from tools.petz.assets.kinds import stem


def to_files(entries: list, decode, encode, dump, path) -> dict:
    """path(entry, extension) -> module-relative file path."""
    files = {}
    for entry in entries:
        try:
            text = dump(decode(entry.data))
            reason = None if encode(json.loads(text)) == entry.data else "its JSON form does not rebuild the same bytes"
        except (ValueError, struct.error) as exc:
            reason = f"does not decode: {exc}"
        entry.file = path(entry, ".json" if reason is None else ".raw")
        files[entry.file] = text if reason is None else entry.data
        if reason is not None:
            entry.note = {"raw": reason}
    return files


def from_files(files: dict, entries: list, encode) -> dict:
    return {entry: files[entry.file] if entry.file.endswith(".raw") else encode(json.loads(files[entry.file]))
            for entry in entries}


def folder_path(folder: str, label=None):
    """A path function for <folder>/<stem>.<ext>; label(entry) gives the game's own name for the file, or None."""
    return lambda entry, extension: f"{folder}/{stem(entry, label(entry) if label else None)}{extension}"
