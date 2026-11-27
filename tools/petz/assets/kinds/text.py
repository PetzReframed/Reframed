"""Plain-text resources, byte for byte under their own names: text/<NAME>.txt and the like.

TXT resources are the game's text tables: behaviour event tables (BEVENT_*), sound lists (the SOUNDS_* lists and
the breeds' *SND lists, which start "Sounds root path=" and name the module's WAV resources), "About" texts and a few
other tables. LOG resources are assertion and exception logs left in the shipped libraries; OUT/PAL is a text
palette listing in Petz 5.exe. Every byte, including CR LF line endings, is kept.
"""

from __future__ import annotations

from tools.petz.assets.kinds import _named_files

KIND = "text"
EXTENSIONS = {"TXT": ".txt", "LOG": ".log", "OUT": ".out"}
TYPES = tuple(EXTENSIONS)
README = (
    "| `text/<NAME>.txt`, `.log`, `.out` | Original text bytes for TXT tables, sound lists, other "
    "texts, assertion logs and the text palette |"
)


def to_files(entries: list) -> dict:
    return _named_files.to_files(KIND, EXTENSIONS, entries)


def from_files(files: dict, entries: list) -> dict:
    return _named_files.from_files(files, entries)
