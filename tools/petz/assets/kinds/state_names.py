"""STBL resources, the state-name tables of the game's state machines, as readable JSON.

A table is the state names in state order, each ending with a NUL, then one more NUL; the JSON is
{"names": [...]}. Bytes after the closing NUL (table 1000 ends with a line break) are kept as "trailing" hex. A table
that does not rebuild exactly keeps its original bytes.
"""

from __future__ import annotations

import json

from tools.petz.assets.kinds import _json_or_raw

KIND = "state names"
TYPES = ("STBL",)
README = "state names/<id>.json: state-name tables of the state machines (STBL), names in state order."


def decode(data: bytes) -> dict:
    end = data.find(b"\0\0")
    if end < 0:
        raise ValueError("no closing NUL")
    names = data[:end].split(b"\0") if end else []
    out = {"names": [name.decode("cp1252") for name in names]}
    if end + 2 < len(data):
        out["trailing"] = data[end + 2:].hex()
    return out


def encode(table: dict) -> bytes:
    return b"".join(name.encode("cp1252") + b"\0" for name in table["names"]) + b"\0" + \
        bytes.fromhex(table.get("trailing", ""))


def dump(table: dict) -> bytes:
    rows = ",\n".join("    " + json.dumps(name, ensure_ascii=False) for name in table["names"])
    tail = f',\n  "trailing": {json.dumps(table["trailing"])}' if "trailing" in table else ""
    return ('{\n  "names": [\n' + rows + "\n  ]" + tail + "\n}\n").encode("utf-8")


def to_files(entries: list) -> dict:
    return _json_or_raw.to_files(entries, decode, encode, dump, _json_or_raw.folder_path(KIND))


def from_files(files: dict, entries: list) -> dict:
    return _json_or_raw.from_files(files, entries, encode)
