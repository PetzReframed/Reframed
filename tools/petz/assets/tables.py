"""Petz 5.exe's two data tables the runtime uses, as readable JSON that rebuilds exactly (program/tables/)."""

from __future__ import annotations

import json
import struct

SCRIPT_COMMANDS = "tables/script commands.json"
TEXTURE_REMAP = "tables/texture remap.json"


def script_commands_json(data: bytes, program: str = "Petz 5.exe") -> bytes:
    """48-byte descriptors: argument count, argument type letters (10 bytes), command name (34 bytes)."""
    if len(data) % 48:
        raise ValueError("script command table is not whole 48-byte records")
    rows = []
    for at in range(0, len(data), 48):
        count, = struct.unpack_from("<I", data, at)
        types, name = data[at + 4:at + 14], data[at + 14:at + 48]
        row = {"name": name.split(b"\0", 1)[0].decode("ascii"), "arguments": count,
               "types": types.split(b"\0", 1)[0].decode("ascii")}
        rows.append(row)
    text = ",\n".join("    " + json.dumps(row) for row in rows)
    result = (f'{{\n  "about": "Script (SCP) command descriptors of {program} in opcode order from 0x40000000: name, '
              'argument count, argument type letters.",\n  "commands": [\n' + text + "\n  ]\n}\n").encode("utf-8")
    if script_commands_bytes(result) != data:
        raise ValueError("script command table does not round-trip")
    return result


def script_commands_bytes(text: bytes) -> bytes:
    out = bytearray()
    for row in json.loads(text)["commands"]:
        types, name = row["types"].encode("ascii"), row["name"].encode("ascii")
        if len(types) > 9 or len(name) > 33:
            raise ValueError(f"script command {row['name']!r} does not fit its descriptor")
        out += struct.pack("<I", row["arguments"]) + types.ljust(10, b"\0") + name.ljust(34, b"\0")
    return bytes(out)


def texture_remap_json(data: bytes) -> bytes:
    """Two 10x10 shade tables (values 0-9)."""
    if len(data) != 200:
        raise ValueError("texture remap tables are 200 bytes")
    tables = [[list(data[t * 100 + r * 10:t * 100 + r * 10 + 10]) for r in range(10)] for t in range(2)]
    body = ",\n".join("    [\n" + ",\n".join("      " + json.dumps(row) for row in table) + "\n    ]" for table in tables)
    result = ('{\n  "about": "Two 10x10 texture shade remap tables of Petz 5.exe (RVA 0x244d28).",\n  "tables": [\n'
              + body + "\n  ]\n}\n").encode("utf-8")
    if texture_remap_bytes(result) != data:
        raise ValueError("texture remap tables do not round-trip")
    return result


def texture_remap_bytes(text: bytes) -> bytes:
    return bytes(value for table in json.loads(text)["tables"] for row in table for value in row)


CODECS = {SCRIPT_COMMANDS: script_commands_bytes, TEXTURE_REMAP: texture_remap_bytes}
