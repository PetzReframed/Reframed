"""SCP resources, the behaviour scripts, byte for byte under their own names: scripts/<NAME>.scp.

A binary script library (header "PFM_[V2.001]..."): the actions and their compiled scripts that ScriptSprite loads
and server/petz/scp.py decodes. Kept exactly as shipped; it is not a text format.
"""

from __future__ import annotations

from tools.petz.assets.kinds import _named_files

KIND = "scripts"
EXTENSIONS = {"SCP": ".scp"}
TYPES = tuple(EXTENSIONS)
README = (
    "| `scripts/<NAME>.scp` | Original compiled behaviour script libraries. See the [SCP "
    "decoder](../../server/petz/scp.py). |"
)


def to_files(entries: list) -> dict:
    return _named_files.to_files(KIND, EXTENSIONS, entries)


def from_files(files: dict, entries: list) -> dict:
    return _named_files.from_files(files, entries)
