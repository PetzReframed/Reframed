"""16-bit version resources as JSON block trees that rebuild byte-exactly: version/<id>.json (server/oddballz/win16.py)."""

from __future__ import annotations

import json

from server.oddballz import win16
from tools.petz.assets.kinds import _json_or_raw

KIND = "version"
TYPES = (16,)
README = ("version/<id>.json: version information (RT_VERSION, 16-bit form) as its block tree; version strings as "
          "text, the fixed file info as hex.")


def decode(data: bytes) -> dict:
    value, end = win16.version(data)
    if end != len(data):
        raise ValueError("bytes after the version block")
    return value


def _dump(value: dict) -> bytes:
    return (json.dumps(value, indent=1, ensure_ascii=False) + "\n").encode("utf-8")


def to_files(entries: list) -> dict:
    return _json_or_raw.to_files(entries, decode, win16.version_bytes, _dump, _json_or_raw.folder_path(KIND))


def from_files(files: dict, entries: list) -> dict:
    return _json_or_raw.from_files(files, entries, win16.version_bytes)
