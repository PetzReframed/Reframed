"""RT_ACCELERATOR tables as readable JSON that rebuilds byte-exactly.

Each entry is {"key", "id", "flags"}. A character key is written as in a resource script: "^A".."^Z" for the control
characters 1-26, the character itself when printable; a VIRTKEY entry names its key ("VK_F1", "A", "5"). Any other
key code stays a number. The end-of-table bit is implied by the last entry; a non-zero padding word is kept.
"""

from __future__ import annotations

import json
import struct

from tools.petz.assets.kinds import _json_or_raw

KIND = "accelerators"
TYPES = (9,)
README = "| `accelerators/<id>.json` | RT_ACCELERATOR keyboard shortcuts with key, command ID and flags |"

FVIRTKEY, FEND = 0x01, 0x80
FLAGS = {0x01: "VIRTKEY", 0x02: "NOINVERT", 0x04: "SHIFT", 0x08: "CONTROL", 0x10: "ALT"}
FLAG_BITS = {name: bit for bit, name in FLAGS.items()}
VK = {0x08: "VK_BACK", 0x09: "VK_TAB", 0x0D: "VK_RETURN", 0x13: "VK_PAUSE", 0x1B: "VK_ESCAPE", 0x20: "VK_SPACE",
      0x21: "VK_PRIOR", 0x22: "VK_NEXT", 0x23: "VK_END", 0x24: "VK_HOME", 0x25: "VK_LEFT", 0x26: "VK_UP",
      0x27: "VK_RIGHT", 0x28: "VK_DOWN", 0x2D: "VK_INSERT", 0x2E: "VK_DELETE", 0x2F: "VK_HELP",
      **{0x30 + n: str(n) for n in range(10)}, **{0x41 + n: chr(0x41 + n) for n in range(26)},
      **{0x60 + n: f"VK_NUMPAD{n}" for n in range(10)}, 0x6A: "VK_MULTIPLY", 0x6B: "VK_ADD", 0x6D: "VK_SUBTRACT",
      0x6E: "VK_DECIMAL", 0x6F: "VK_DIVIDE", **{0x70 + n: f"VK_F{n + 1}" for n in range(24)}}
VK_CODES = {name: code for code, name in VK.items()}


def _key_name(flags: int, code: int):
    if flags & FVIRTKEY:
        return VK.get(code, code)
    if 1 <= code <= 26:
        return "^" + chr(64 + code)
    return chr(code) if 0x20 <= code <= 0x7E else code


def _key_code(flags: int, key) -> int:
    if isinstance(key, int):
        return key
    if flags & FVIRTKEY:
        return VK_CODES[key]
    return ord(key[1]) - 64 if len(key) == 2 and key[0] == "^" else ord(key)


def decode(data: bytes) -> dict:
    entries = []
    for offset in range(0, len(data) - len(data) % 8, 8):
        flags, key, ident, padding = struct.unpack_from("<HHHH", data, offset)
        entry = {"key": _key_name(flags, key), "id": ident}
        names = [name for bit, name in FLAGS.items() if flags & bit]
        rest = flags & ~sum(FLAGS) & ~FEND
        entry["flags"] = names + ([f"0x{rest:04X}"] if rest else [])
        if padding:
            entry["padding"] = padding
        entries.append(entry)
        if flags & FEND:
            break
    out = {"entries": entries}
    if len(entries) * 8 < len(data):
        out["trailing"] = data[len(entries) * 8:].hex()
    return out


def encode(table: dict) -> bytes:
    out = bytearray()
    entries = table["entries"]
    for index, entry in enumerate(entries):
        flags = sum(FLAG_BITS[name] if name in FLAG_BITS else int(name, 16) for name in entry["flags"])
        flags |= FEND if index == len(entries) - 1 else 0
        out += struct.pack("<HHHH", flags, _key_code(flags, entry["key"]), entry["id"], entry.get("padding", 0))
    return bytes(out) + bytes.fromhex(table.get("trailing", ""))


def dump(table: dict) -> bytes:
    """JSON text with one entry per line."""
    rows = ",\n".join("    " + json.dumps(entry) for entry in table["entries"])
    tail = f',\n  "trailing": {json.dumps(table["trailing"])}' if "trailing" in table else ""
    return ('{\n  "entries": [\n' + rows + "\n  ]" + tail + "\n}\n").encode("utf-8")


def to_files(entries: list) -> dict:
    return _json_or_raw.to_files(entries, decode, encode, dump, _json_or_raw.folder_path(KIND))


def from_files(files: dict, entries: list) -> dict:
    return _json_or_raw.from_files(files, entries, encode)
