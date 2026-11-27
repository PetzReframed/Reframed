"""PALT resources, the program's palettes, as JSON: palettes/<id>.json, {"colours": ["#rrggbb", ...]}.

A PALT is bare red, green, blue bytes: 16 colours (10016) and 256 colours (10256) in the program. A resource that
does not rebuild exactly from its colours keeps its original bytes.
"""

from __future__ import annotations

import json

from server.oddballz import tables
from tools.petz.assets.kinds import _json_or_raw

KIND = "palettes"
TYPES = ("PALT",)
README = "| `palettes/<id>.json` | PALT colours in original palette order, written as `#rrggbb` |"


def _decode(data: bytes) -> dict:
    return {"colours": tables.palette(data)}


def _encode(value: dict) -> bytes:
    return tables.palette_bytes(value["colours"])


def _dump(value: dict) -> bytes:
    colours = value["colours"]
    rows = [", ".join(json.dumps(colour) for colour in colours[at:at + 8]) for at in range(0, len(colours), 8)]
    return ('{\n  "colours": [\n' + ",\n".join("    " + row for row in rows) + "\n  ]\n}\n").encode("utf-8")


def to_files(entries: list) -> dict:
    return _json_or_raw.to_files(entries, _decode, _encode, _dump, _json_or_raw.folder_path(KIND))


def from_files(files: dict, entries: list) -> dict:
    return _json_or_raw.from_files(files, entries, _encode)
