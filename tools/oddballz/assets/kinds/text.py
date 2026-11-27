"""Text resources, byte for byte under their own names: text/<NAME>.<type>.

TAG (an egg's name and shelf place), INF and DEF (info pages and their observation forms), STB (tip strings), TXT
(sound lists), SDB and RDB (brain tables) and OUT (the palette as resource-script text). All are Windows-1252 text
with CR LF line ends; server/oddballz/tables.py reads them.
"""

from __future__ import annotations

from tools.petz.assets.kinds import _named_files

KIND = "text"
EXTENSIONS = {kind: "." + kind.lower() for kind in ("TXT", "TAG", "INF", "DEF", "STB", "SDB", "RDB", "OUT")}
TYPES = tuple(EXTENSIONS)
README = (
    "| `text/<NAME>.tag`, `.inf`, `.def`, `.stb`, `.txt`, `.sdb`, `.rdb`, `.out` | Original text bytes "
    "for egg tags, information pages and forms, tips, sound lists, brain tables and the palette listing "
    "|"
)


def to_files(entries: list) -> dict:
    return _named_files.to_files(KIND, EXTENSIONS, entries)


def from_files(files: dict, entries: list) -> dict:
    return _named_files.from_files(files, entries)
