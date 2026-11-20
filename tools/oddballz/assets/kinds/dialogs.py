"""16-bit dialog templates as readable JSON that rebuilds byte-exactly: dialogs/<id> <caption>.json.

Decoded field by field (server/oddballz/win16.py): position and size, style as hex, menu, class, caption, font and every
control with its class (a predefined class by name), text or resource number, style and creation data. A template
that does not rebuild exactly from its JSON keeps its original bytes.
"""

from __future__ import annotations

from server.oddballz import win16
from tools.petz.assets.kinds import _json_or_raw
from tools.petz.assets.kinds.dialogs import dump

KIND = "dialogs"
TYPES = (5,)
README = ("dialogs/<id> <caption>.json: dialog templates (RT_DIALOG, 16-bit form): position, style, font and every "
          "control; the caption is the dialog's own title, absent when it has none.")


def decode(data: bytes) -> dict:
    value, end = win16.dialog(data)
    if end != len(data):
        raise ValueError("bytes after the last control")
    return value


def _caption(entry) -> str | None:
    try:
        caption = decode(entry.data)["caption"]
    except ValueError:
        return None
    return caption if isinstance(caption, str) and caption.strip() else None


def to_files(entries: list) -> dict:
    return _json_or_raw.to_files(entries, decode, win16.dialog_bytes, dump, _json_or_raw.folder_path(KIND, _caption))


def from_files(files: dict, entries: list) -> dict:
    return _json_or_raw.from_files(files, entries, win16.dialog_bytes)
