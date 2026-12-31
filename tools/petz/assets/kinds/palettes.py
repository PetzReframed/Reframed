"""ACT resources as human- and machine-editable JSON: palettes/<NAME>.json.

Adobe colour tables (256 RGB triples, 768 bytes, or 772 bytes with CS2+ colour count and transparent index) become
structured #rrggbb arrays. The game has two, TEXTURE and TEXTURE2 in Petz 5 Rez.dll. A resource that is not 768 or
772 bytes long stays raw (<NAME>.raw) and its note says why. Legacy .act paths remain readable in from_files.
"""

from __future__ import annotations

import json
import struct

from tools.petz.assets.kinds import _json_or_raw

KIND = "palettes"
TYPES = ("ACT",)
README = "| `palettes/<NAME>.json` | Adobe colour tables (`ACT`) in palette order, written as `#rrggbb` |"
FORMAT = "reframed-act-palette-v1"


def decode_act(data: bytes) -> dict:
    if len(data) not in (768, 772):
        raise ValueError(f"{len(data)} bytes, not an Adobe colour table (768 or 772)")
    colors = [f"#{data[at]:02x}{data[at + 1]:02x}{data[at + 2]:02x}" for at in range(0, 768, 3)]
    out: dict = {"format": FORMAT, "colors": colors}
    if len(data) == 772:
        count, transparent = struct.unpack_from(">Hh", data, 768)
        out["colorCount"] = count
        out["transparentIndex"] = transparent
    return out


def encode_act(value: dict) -> bytes:
    if not isinstance(value, dict):
        raise ValueError("expected an ACT palette JSON object")
    colors = value.get("colors") or value.get("colours")
    if not isinstance(colors, list) or len(colors) != 256:
        raise ValueError("ACT palette requires 256 #rrggbb colour strings")
    buf = bytearray(768)
    for idx, text in enumerate(colors):
        if not isinstance(text, str) or len(text) != 7 or text[0] != "#":
            raise ValueError(f"invalid colour {text!r} at index {idx}")
        rgb = int(text[1:], 16)
        buf[idx * 3] = (rgb >> 16) & 0xFF
        buf[idx * 3 + 1] = (rgb >> 8) & 0xFF
        buf[idx * 3 + 2] = rgb & 0xFF
    if "colorCount" in value or "transparentIndex" in value:
        count = int(value.get("colorCount", 256))
        transparent = int(value.get("transparentIndex", -1))
        buf += struct.pack(">Hh", count, transparent)
    return bytes(buf)


def dump_act(value: dict) -> bytes:
    colors = value["colors"]
    rows = [", ".join(json.dumps(color) for color in colors[at:at + 8]) for at in range(0, 256, 8)]
    lines = [
        "{",
        f'  "format": {json.dumps(FORMAT)},',
    ]
    if "colorCount" in value or "transparentIndex" in value:
        lines.append(f'  "colorCount": {json.dumps(value["colorCount"])},')
        lines.append(f'  "transparentIndex": {json.dumps(value["transparentIndex"])},')
    lines.append('  "colors": [')
    lines.append(",\n".join("    " + row for row in rows))
    lines.append("  ]")
    lines.append("}\n")
    return "\n".join(lines).encode("utf-8")


def to_files(entries: list) -> dict:
    return _json_or_raw.to_files(entries, decode_act, encode_act, dump_act, _json_or_raw.folder_path(KIND))


def from_files(files: dict, entries: list) -> dict:
    out = {}
    for entry in entries:
        raw = files[entry.file]
        if entry.file.endswith(".json"):
            out[entry] = encode_act(json.loads(raw))
        else:
            out[entry] = raw
    return out
