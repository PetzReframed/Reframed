"""Icon groups (RT_GROUP_ICON with their RT_ICON images) as .ico files.

An .ico file is the group with each image's resource id replaced by its file offset, followed by the RT_ICON images
unchanged, so any image viewer opens it. The group's note keeps the image ids in order; an image's note says which
image of the .ico it is. A group or image that does not rebuild exactly stays raw (<id>.group.raw, <id>.image.raw).

File names: a named group keeps its name; a numeric one is its id, plus the caption of the dialog that shows the icon
when exactly one dialog does.
"""

from __future__ import annotations

import struct

from tools.petz.assets.kinds._graphics import RT_GROUP_ICON, RT_ICON, SS_ICON, dialog_labels, groups_from_files, \
    groups_to_files

KIND = "icons"
TYPES = (RT_GROUP_ICON, RT_ICON)
README = ("icons/<id>[ <dialog caption>].ico: icon groups (RT_GROUP_ICON) with their images (RT_ICON); the .ico holds "
          "the images unchanged.")
_TYPES = (RT_GROUP_ICON, RT_ICON, 1)


def _to_file(record: bytes, image: bytes) -> tuple[bytes, bytes]:
    """Group entry (width, height, colours, reserved, planes, bits, size, id) -> .ico entry and image."""
    return record[:8] + struct.pack("<I", len(image)), image


def _from_file(record: bytes, image: bytes, ident: int) -> tuple[bytes, bytes]:
    return record[:8] + struct.pack("<IH", len(image), ident), image


def to_files(entries: list) -> dict:
    return groups_to_files(entries, KIND, "ico", _TYPES, _to_file, _from_file, dialog_labels(entries, SS_ICON))


def from_files(files: dict, entries: list) -> dict:
    return groups_from_files(files, entries, _TYPES, _from_file)
