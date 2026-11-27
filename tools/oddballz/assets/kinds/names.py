"""The NAMETABLE resource (type 15) as JSON: names/<id>.json, {"names": [[type id, resource id, "TYPE", "NAME"], ...]}.

It is the list that gives the module's numbered custom resources their type names and resource names
(server/oddballz/ne.py). The same names are in module.json; this file is what rebuilds the resource itself.
"""

from __future__ import annotations

import json

from server.oddballz import ne
from tools.petz.assets.kinds import _json_or_raw

KIND = "names"
TYPES = (ne.RT_NAMETABLE,)
README = (
    "| `names/<id>.json` | NAMETABLE entries giving the type name and resource name of each numbered "
    "custom resource |"
)


def decode(data: bytes) -> dict:
    return {"names": [list(record) for record in ne.nametable(data)]}


def encode(value: dict) -> bytes:
    return ne.nametable_bytes(value["names"])


def _dump(value: dict) -> bytes:
    rows = ",\n".join("    " + json.dumps(record, ensure_ascii=False) for record in value["names"])
    return ('{\n  "names": [\n' + rows + "\n  ]\n}\n").encode("utf-8")


def to_files(entries: list) -> dict:
    return _json_or_raw.to_files(entries, decode, encode, _dump, _json_or_raw.folder_path(KIND))


def from_files(files: dict, entries: list) -> dict:
    return _json_or_raw.from_files(files, entries, encode)
