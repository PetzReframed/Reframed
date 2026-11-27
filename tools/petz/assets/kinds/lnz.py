"""LNZ and CLZ resources, byte for byte under their own names: lnz/<NAME>.lnz and lnz/<NAME>.clz.

LNZ files are the text definitions the game's LnzInfo reads for a pet or host's body (ballz, lines, colours, eyes,
textures) and the species master files; CLZ files are the [Add Clothing] definitions of garments. Every shipped
one is plain ASCII text with CR LF line endings, kept exactly as shipped.
"""

from __future__ import annotations

from tools.petz.assets.kinds import _named_files

KIND = "lnz"
EXTENSIONS = {"LNZ": ".lnz", "CLZ": ".clz"}
TYPES = tuple(EXTENSIONS)
README = (
    "| `lnz/<NAME>.lnz`, `.clz` | Original ballz and linez definition text for pets and hosts (LNZ) or "
    "garments (CLZ) |"
)


def to_files(entries: list) -> dict:
    return _named_files.to_files(KIND, EXTENSIONS, entries)


def from_files(files: dict, entries: list) -> dict:
    return _named_files.from_files(files, entries)
