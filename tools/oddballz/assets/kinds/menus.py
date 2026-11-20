"""16-bit menu templates as JSON item trees that rebuild byte-exactly: menus/<id>.json (server/oddballz/win16.py)."""

from __future__ import annotations

import json

from server.oddballz import win16
from tools.petz.assets.kinds import _json_or_raw

KIND = "menus"
TYPES = (4,)
README = "menus/<id>.json: menu templates (RT_MENU, 16-bit form) as item trees; flags as stored (hex)."


def decode(data: bytes) -> dict:
    value, end = win16.menu(data)
    if end != len(data):
        raise ValueError("bytes after the last item")
    return value


def _dump(value: dict) -> bytes:
    return (json.dumps(value, indent=1, ensure_ascii=False) + "\n").encode("utf-8")


def to_files(entries: list) -> dict:
    return _json_or_raw.to_files(entries, decode, win16.menu_bytes, _dump, _json_or_raw.folder_path(KIND))


def from_files(files: dict, entries: list) -> dict:
    return _json_or_raw.from_files(files, entries, win16.menu_bytes)
