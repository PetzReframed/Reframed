"""BHD and BDT resources, the ballz animations, byte for byte under their own names: animations/<NAME>.bhd, .bdt.

A BHD resource is an animation header (ball sizes and the directory of every animation's frames); the BDT
resources it names (<NAME>0.bdt, <NAME>1.bdt, ...) hold the frame data. XBallzData reads them; server/petz/assets.py
decodes the directory and frames. Binary, kept exactly as shipped.
"""

from __future__ import annotations

from tools.petz.assets.kinds import _named_files

KIND = "animations"
EXTENSIONS = {"BHD": ".bhd", "BDT": ".bdt"}
TYPES = tuple(EXTENSIONS)
README = "animations/<NAME>.bhd, .bdt: ballz animation headers (BHD) and frame data (BDT), binary, byte for byte."


def to_files(entries: list) -> dict:
    return _named_files.to_files(KIND, EXTENSIONS, entries)


def from_files(files: dict, entries: list) -> dict:
    return _named_files.from_files(files, entries)
