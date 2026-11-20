"""The small Oddballz data formats: its text tables, the palettes and the state-name tables.

Text resources are Windows-1252 text with CR LF line ends, padded with NULs to the resource's 512-byte unit:
  TAG  an egg's tag: the creature's name, then its tray and slot on the shelf
  INF  an info page (free text)          DEF  the observation form of an info page (free text)
  STB  the creature's tip strings, "[ODDBALLZ]" then "stringN=text" lines
  TXT  a sound list: "Sounds root path=<folder>" then one sound file per line (the line number is the sound's id)
  SDB, RDB  brain tables: "DTB Section N:" blocks of rows of numbers, closed by "End of DTB"
  OUT  the palette as resource-script text: "<id> PAL BEGIN", quoted lines of four hex bytes, "END;"
LNZ text is read by server.petz.assets.lnz_sections as it is.
PALT is a palette as bare red, green, blue bytes (16 or 256 colours); STBL is a list of NUL-ended state names.
"""

from __future__ import annotations

import re


class TableError(ValueError):
    """A text table that is not in its expected form."""


def text_size(data: bytes) -> int:
    """The true length of a text resource: without the NULs it is padded with."""
    return len(data.rstrip(b"\0"))


def lines(data: bytes) -> list:
    """The lines of a text resource (padding ignored)."""
    return data[:text_size(data)].decode("cp1252").split("\r\n")


def tag(data: bytes) -> dict:
    """An egg's TAG: {"name", "tray", "slot"}."""
    rows = [row for row in lines(data) if row.strip()]
    place = re.fullmatch(r"\s*(\d+)\s+(\d+)\s*", rows[1]) if len(rows) == 2 else None
    if place is None:
        raise TableError("TAG is not a name and two numbers")
    return {"name": rows[0].strip(), "tray": int(place[1]), "slot": int(place[2])}


def tips(data: bytes) -> list:
    """The strings of an STB, in the order of their numbers."""
    rows = [row for row in lines(data) if row.strip()]
    if not rows or rows[0].strip() != "[ODDBALLZ]":
        raise TableError("STB does not start with [ODDBALLZ]")
    found = []
    for row in rows[1:]:
        entry = re.fullmatch(r"string(\d+)=(.*)", row)
        if entry is None or int(entry[1]) != len(found):
            raise TableError(f"STB line is not string{len(found)}=...: {row[:40]!r}")
        found.append(entry[2])
    return found


def sound_list(data: bytes) -> dict:
    """A sound list: {"root", "sounds": [path, ...]}; a sound's id is its place in the list."""
    rows = lines(data)
    head = "Sounds root path="
    if not rows[0].startswith(head):
        raise TableError("TXT is not a sound list")
    return {"root": rows[0][len(head):], "sounds": [row for row in rows[1:] if row.strip()]}


def is_sound_list(data: bytes) -> bool:
    return data.startswith(b"Sounds root path=")


def brain_table(data: bytes) -> list:
    """The sections of an SDB or RDB: [[row of numbers, ...], ...] in section order."""
    sections, closed = [], False
    for row in lines(data):
        if not row.strip():
            continue
        if closed:
            raise TableError("text after End of DTB")
        head = re.fullmatch(r"DTB Section (\d+):", row.strip())
        if head:
            if int(head[1]) != len(sections) + 1:
                raise TableError("DTB sections are not numbered in order")
            sections.append([])
        elif row.strip() == "End of DTB":
            closed = True
        else:
            if not sections or not re.fullmatch(r"\s*-?\d+(\s+-?\d+)*\s*", row):
                raise TableError(f"DTB row is not numbers: {row[:40]!r}")
            sections[-1].append([int(value) for value in row.split()])
    if not closed:
        raise TableError("DTB has no End of DTB")
    return sections


def palette_text(data: bytes) -> dict:
    """The OUT palette listing: {"id", "bytes": the bytes its quoted hex lines give}."""
    rows = [row.strip() for row in lines(data) if row.strip() and not row.strip().startswith("//")]
    head = re.fullmatch(r"(\d+) PAL BEGIN", rows[0]) if rows else None
    if head is None or rows[-1] != "END;":
        raise TableError("OUT is not a PAL listing")
    out = bytearray()
    for row in rows[1:-1]:
        if not re.fullmatch(r"'[0-9A-Fa-f]{2}( [0-9A-Fa-f]{2})*'", row):
            raise TableError(f"PAL line is not quoted hex bytes: {row[:40]!r}")
        out += bytes.fromhex(row[1:-1])
    return {"id": int(head[1]), "bytes": bytes(out)}


def palette_size(data: bytes) -> int:
    """The true length of a PALT resource: whole colours up to the last byte that is not padding. (A palette that
    ended in black would be cut short by this rule; both Oddballz palettes end in white.)"""
    return -(-len(data.rstrip(b"\0")) // 3) * 3


def palette(data: bytes) -> list:
    """A PALT's colours as "#rrggbb", from its true bytes."""
    if not data or len(data) % 3 or len(data) > 768:
        raise TableError("PALT is not 1 to 256 red, green, blue triples")
    return ["#" + data[at:at + 3].hex() for at in range(0, len(data), 3)]


def palette_bytes(colours: list) -> bytes:
    return b"".join(bytes.fromhex(colour[1:]) for colour in colours)


def state_names_size(data: bytes) -> int:
    """The true length of an STBL resource: its names and the NUL that closes the list."""
    end = data.find(b"\0\0")
    if end < 0:
        raise TableError("STBL has no closing NUL")
    return end + 2


def state_names(data: bytes) -> list:
    """The names of an STBL in state order (padding ignored)."""
    size = state_names_size(data)
    return [name.decode("cp1252") for name in data[:size - 2].split(b"\0")] if size > 2 else []
