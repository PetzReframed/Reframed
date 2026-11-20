"""16-bit string tables as one readable JSON file per module: strings.json, {"<string id>": "text"}.

Block N holds ids (N-1)*16 to N*16-1, each string a length byte and Windows-1252 bytes (server/oddballz/win16.py); an
empty string is left out. A string that is not Windows-1252 text is written as {"hex": "..."}.
"""

from __future__ import annotations

import json

from server.oddballz import win16

KIND = "strings"
TYPES = (6,)
README = 'strings.json: the module\'s string tables (RT_STRING, 16-bit form), {"<string id>": "text"} in id order.'
FILE = "strings.json"


def to_files(entries: list) -> dict:
    table = {}
    for entry in entries:
        if not isinstance(entry.name, int) or not 1 <= entry.name <= 4096:
            raise ValueError(f"string table block {entry.name!r} is not a block number")
        values, end = win16.strings(entry.data)
        if end != len(entry.data):
            raise ValueError(f"string table block {entry.name} has bytes after its 16 strings")
        entry.file, entry.note = FILE, {}
        table.update({(entry.name - 1) * 16 + index: value for index, value in enumerate(values) if value != ""})
    rows = ",\n".join(f"  {json.dumps(str(key))}: {json.dumps(value, ensure_ascii=False)}"
                      for key, value in sorted(table.items()))
    return {FILE: ("{\n" + rows + "\n}\n" if rows else "{}\n").encode("utf-8")}


def from_files(files: dict, entries: list) -> dict:
    table = {int(key): value for key, value in json.loads(files[FILE]).items()}
    blocks = {entry.name for entry in entries}
    orphans = sorted(key for key in table if key // 16 + 1 not in blocks)
    if orphans:
        raise ValueError(f"strings without a string table block in this module: {orphans[:10]}")
    return {entry: win16.strings_bytes([table.get((entry.name - 1) * 16 + index, "") for index in range(16)])
            for entry in entries}
