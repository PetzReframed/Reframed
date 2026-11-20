"""Icon groups (RT_GROUP_ICON with their RT_ICON images) as .ico files: tools.petz.assets.kinds.icons without its dialog
labels (they read 32-bit dialog templates). The resources have the same form in 16-bit modules."""

from __future__ import annotations

from tools.petz.assets.kinds._graphics import groups_from_files, groups_to_files
from tools.petz.assets.kinds.icons import _TYPES, _from_file, _to_file

KIND = "icons"
TYPES = _TYPES[:2]
README = "icons/<id>.ico: icon groups (RT_GROUP_ICON) with their images (RT_ICON); the .ico holds the images unchanged."


def to_files(entries: list) -> dict:
    return groups_to_files(entries, KIND, "ico", _TYPES, _to_file, _from_file, {})


def from_files(files: dict, entries: list) -> dict:
    return groups_from_files(files, entries, _TYPES, _from_file)
