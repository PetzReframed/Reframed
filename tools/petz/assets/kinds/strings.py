"""RT_STRING tables as one readable JSON file per module: {"<string id>": "text"}.

Windows stores string tables in blocks of 16 UTF-16 strings; block N holds ids (N-1)*16 .. N*16-1 and an empty
string is simply absent. The JSON lists every non-empty string by its id, in id order. Every string in the game's
own modules is Windows-1252 text, so the JSON text is exactly what LoadStringA gives the game. A module with string
tables in several languages gets strings/<language>.json instead. A string that is not valid UTF-16 is written as
{"utf16le": "<hex>"}; a block stored with fewer than 16 entries or with bytes after them keeps that in its note.

Also the shared naming helpers (display_name, module_names, string_table): the game's own names for modules and
resources, so every kind names files the same way.
"""

from __future__ import annotations

import json
import struct

from tools.petz.assets.kinds import Entry, _utf16

KIND = "strings"
TYPES = (6,)
README = ("strings.json: the module's string tables (RT_STRING), {\"<string id>\": \"text\"} in id order "
          "(strings/<language>.json when a module has several languages).")


def decode_block(data: bytes) -> tuple[list, dict]:
    """The block's strings (index 0..15, "" for absent) and its note (only for a non-standard block)."""
    strings, pos = [], 0
    while len(strings) < 16 and pos + 2 <= len(data):
        length, = struct.unpack_from("<H", data, pos)
        raw = data[pos + 2:pos + 2 + 2 * length]
        if len(raw) != 2 * length:
            raise ValueError("string runs past the end of its block")
        strings.append(_utf16.text(raw))
        pos += 2 + 2 * length
    note = {}
    if len(strings) < 16:
        note["count"] = len(strings)
    if pos < len(data):
        note["trailing"] = data[pos:].hex()
    return strings + [""] * (16 - len(strings)), note


def encode_block(strings: list, note: dict) -> bytes:
    out = bytearray()
    for value in strings[:note.get("count", 16)]:
        raw = bytes.fromhex(value["utf16le"]) if isinstance(value, dict) else value.encode("utf-16-le")
        out += struct.pack("<H", len(raw) // 2) + raw
    return bytes(out) + bytes.fromhex(note.get("trailing", ""))


def _path(entries: list, language: int) -> str:
    return "strings.json" if len({entry.language for entry in entries}) == 1 else f"strings/{language}.json"


def _dump(table: dict) -> bytes:
    rows = ",\n".join(f"  {json.dumps(str(key))}: {json.dumps(value, ensure_ascii=False)}"
                      for key, value in sorted(table.items()))
    return ("{\n" + rows + "\n}\n" if rows else "{}\n").encode("utf-8")


def to_files(entries: list) -> dict:
    tables = {}
    for entry in entries:
        if not isinstance(entry.name, int) or not 1 <= entry.name <= 4096:
            raise ValueError(f"string table block {entry.name!r} is not a block number")
        strings, entry.note = decode_block(entry.data)
        entry.file = _path(entries, entry.language)
        table = tables.setdefault(entry.file, {})
        for index, value in enumerate(strings):
            if value != "":
                table[(entry.name - 1) * 16 + index] = value
    return {path: _dump(table) for path, table in tables.items()}


def from_files(files: dict, entries: list) -> dict:
    tables = {path: {int(key): value for key, value in json.loads(files[path]).items()}
              for path in {entry.file for entry in entries}}
    claimed = {(entry.file, entry.name) for entry in entries}
    orphans = [(path, key) for path, table in tables.items() for key in table if (path, key // 16 + 1) not in claimed]
    if orphans:
        raise ValueError(f"strings without a string table block in this module: {orphans[:10]}")
    return {entry: encode_block([tables[entry.file].get((entry.name - 1) * 16 + index, "") for index in range(16)],
                                entry.note) for entry in entries}


# --- naming helpers shared by all kinds ----------------------------------------------------------------------------

def string_table(entries: list, language: int | None = None) -> dict:
    """{string id: text} of a module's RT_STRING blocks (entries with data), for one language (default: the first)."""
    blocks = [entry for entry in entries if entry.type == 6 and entry.data is not None and isinstance(entry.name, int)]
    language = blocks[0].language if blocks and language is None else language
    table = {}
    for entry in blocks:
        if entry.language == language:
            for index, value in enumerate(decode_block(entry.data)[0]):
                if isinstance(value, str) and value:
                    table[(entry.name - 1) * 16 + index] = value
    return table


def module_names(entries: list) -> dict:
    """The names a breed, toy, garment or room module gives itself, else {}.

    Such a module has a LoadInfo record (RCDATA 1003) and three strings: 1001 its name (the breed, toy, garment or
    room name, which the shipped file is named after), 1000 the name its LoadInfo record carries (a breed's default
    pet name, otherwise the item's name again) and 1002 a short internal code. Only returned when string 1000 agrees
    with the LoadInfo record, so a module that merely has strings with those ids is not mistaken for one."""
    from tools.petz.assets.kinds import load_info
    records = load_info.records(entries)
    table = string_table(entries)
    if not records or 1001 not in table or table.get(1000) != records[0]["name"]:
        return {}
    return {key: table[ident] for key, ident in (("name", 1001), ("item name", 1000), ("code", 1002)) if ident in table}


def display_name(entries: list, entry: Entry | None = None) -> str | None:
    """The game's own plain-word name for a module (entry None) or one of its resources; None when the game's data
    has none (then name it by its id).

    Module: string 1001 of a breed, toy, garment or room module ("Alley Cat", "Bacon Treat Box", "Adoption Center").
    Resource: a dialog's caption. entries are the module's entries with their data (as given to to_files)."""
    if entry is None:
        return module_names(entries).get("name")
    if entry.type == 5 and entry.data is not None:
        from tools.petz.assets.kinds import dialogs
        return dialogs.caption(entry.data)
    return None
