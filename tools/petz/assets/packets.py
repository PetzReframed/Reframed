"""The source/ packets of the asset directory made from Petz 5.exe's resources and tables (program/), as recipes.

A recipe is the packet's bytes as a list of parts: literal bytes ({"hex"} / {"zeros"}), a resource of program/
({"resource": [type, name, language]}), a table of program/ ({"table": name}) or a plain file of the tree
({"file": tree path}). Recipes are derived once from the packets server.petz.import_assets wrote (tools/petz/assets/packets.json)
and the build checks each made packet with the runtime's own decoder. When petz changes a packet format, write the
new packet with server.petz.import_assets from the installation and derive its recipe again (python -m tools.petz.assets recipes).
"""

from __future__ import annotations

import json
from pathlib import Path

RECIPES = Path(__file__).with_name("packets.json")
MIN_PART = 16
# What each packet may be made of (keeps a short resource from matching header bytes by chance).
SOURCES = {
    "cursor-resources.bin": {"types": [12, 1]},
    "palette-resources.bin": {"types": ["BMP", "OUT"]},
    "state-name-resources.bin": {"types": ["STBL", 6]},
    "shell-media-resources.bin": {"types": [2]},
    "application-icon-resources.bin": {"types": [14, 3]},
    "application-splash-resources.bin": {"types": [2, 5], "files": ["text/petzsplash.txt", "text/catzsplash.txt",
                                                                     "text/dogzsplash.txt"]},
    "application-ui-resources.bin": {"types": [4, 9, 2, 5]},
    "scp-commands.bin": {"tables": ["script commands"]},
    "texture-remap.bin": {"tables": ["texture remap"]},
}


def derive(packet: bytes, candidates: list) -> list:
    """Parts that rebuild packet: candidates is [(part, bytes)], tried longest first at every position."""
    index: dict = {}
    for part, data in candidates:
        if len(data) >= MIN_PART and any(data):
            index.setdefault(data[:MIN_PART], []).append((part, data))
    for rows in index.values():
        rows.sort(key=lambda row: -len(row[1]))
    parts, literal, position = [], bytearray(), 0

    def flush():
        if literal:
            parts.append({"zeros": len(literal)} if not any(literal) and len(literal) > 64 else {"hex": literal.hex()})
            literal.clear()

    while position < len(packet):
        match = next((row for row in index.get(packet[position:position + MIN_PART], ())
                      if packet.startswith(row[1], position)), None)
        if match is None:
            literal.append(packet[position])
            position += 1
            continue
        flush()
        parts.append(match[0])
        position += len(match[1])
    flush()
    return parts


def assemble(parts: list, resource, table, file) -> bytes:
    """Packet bytes from parts; resource(key), table(name), file(tree path) return bytes."""
    out = bytearray()
    for part in parts:
        if "hex" in part:
            out += bytes.fromhex(part["hex"])
        elif "zeros" in part:
            out += bytes(part["zeros"])
        elif "resource" in part:
            out += resource(tuple(part["resource"]))
        elif "table" in part:
            out += table(part["table"])
        else:
            out += file(part["file"])
    return bytes(out)


def load() -> dict:
    return json.loads(RECIPES.read_text(encoding="utf-8"))


def save(recipes: dict) -> None:
    rows = []
    for name, parts in recipes.items():
        body = ",\n".join("    " + json.dumps(part) for part in parts)
        rows.append(f"  {json.dumps(name)}: [\n{body}\n  ]")
    RECIPES.write_bytes(("{\n" + ",\n".join(rows) + "\n}\n").encode("utf-8"))
