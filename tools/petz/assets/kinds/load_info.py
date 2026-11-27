"""RCDATA 1003, the LoadInfo records of a breed, toy, garment or room module, as readable JSON.

The game reads this resource in XDownload::GetDefaultLoadInfoFromDLL: a count, then one 72-byte record per item the
module adds (a treat box and its treat are two): the sprite class name and the item's display name (32 bytes each,
NUL-padded), its id and its LoadInfo flags. The JSON is {"items": [{"sprite", "name", "id", "flags"}]}. Any other
RCDATA resource, or a record that does not rebuild exactly, keeps its original bytes.
"""

from __future__ import annotations

import json
import struct

from tools.petz.assets.kinds import _json_or_raw

KIND = "load info"
TYPES = (10,)
README = (
    "| `load info.json` | LoadInfo records (RCDATA 1003) with the sprite class, display name, ID and "
    "flags for each item the module adds |"
)
RECORD = struct.Struct("<32s32sII")


def decode(data: bytes) -> dict:
    count, = struct.unpack_from("<I", data)
    if count < 1 or len(data) != 4 + count * RECORD.size:
        raise ValueError(f"{len(data)} bytes do not hold {count} LoadInfo records")
    items = []
    for sprite, name, ident, flags in RECORD.iter_unpack(data[4:]):
        items.append({"sprite": sprite.split(b"\0")[0].decode("cp1252"), "name": name.split(b"\0")[0].decode("cp1252"),
                      "id": ident, "flags": f"0x{flags:08X}"})
    return {"items": items}


def encode(info: dict) -> bytes:
    out = bytearray(struct.pack("<I", len(info["items"])))
    for item in info["items"]:
        out += RECORD.pack(item["sprite"].encode("cp1252"), item["name"].encode("cp1252"), item["id"],
                           int(item["flags"], 16))
    return bytes(out)


def dump(info: dict) -> bytes:
    rows = ",\n".join("    " + json.dumps(item, ensure_ascii=False) for item in info["items"])
    return ('{\n  "items": [\n' + rows + "\n  ]\n}\n").encode("utf-8")


def _path(entry, extension: str) -> str:
    if entry.name == 1003 and extension == ".json" and \
            sum(1 for other in entry.module_entries if (other.type, other.name) == (10, 1003)) == 1:
        return KIND + extension
    return _json_or_raw.folder_path(KIND)(entry, extension)


def to_files(entries: list) -> dict:
    loadable = [entry for entry in entries if entry.name == 1003]
    files = _json_or_raw.to_files(loadable, decode, encode, dump, _path)
    for entry in entries:
        if entry.name != 1003:
            entry.file, entry.note = _path(entry, ".raw"), {"raw": "not a LoadInfo record (only RCDATA 1003 is one)"}
            files[entry.file] = entry.data
    return files


def from_files(files: dict, entries: list) -> dict:
    return _json_or_raw.from_files(files, entries, encode)


def records(entries: list) -> list:
    """The LoadInfo items of a module (entries with data), [] when it has none (shared naming helper)."""
    for entry in entries:
        if entry.type == 10 and entry.name == 1003 and entry.data is not None:
            try:
                return decode(entry.data)["items"]
            except (ValueError, UnicodeError):
                return []
    return []
