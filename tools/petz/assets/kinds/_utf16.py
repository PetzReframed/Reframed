"""Shared reader/writer for the UTF-16 fields of Windows resource templates (dialogs, menus, version info).

A string that is not valid UTF-16 text (a lone surrogate) is kept as {"utf16le": "<hex>"} so it still rebuilds
byte-exactly; every other string is plain JSON text.
"""

from __future__ import annotations

import struct


class Reader:
    def __init__(self, data: bytes):
        self.data = data
        self.pos = 0

    def take(self, fmt: str) -> tuple:
        return struct.unpack(fmt, self.raw(struct.calcsize(fmt)))

    def raw(self, size: int) -> bytes:
        if self.pos + size > len(self.data):
            raise ValueError(f"truncated at byte {self.pos}")
        self.pos += size
        return self.data[self.pos - size:self.pos]

    def string(self):
        end = self.pos
        while self.data[end:end + 2] != b"\0\0":
            if end + 2 > len(self.data):
                raise ValueError(f"unterminated string at byte {self.pos}")
            end += 2
        raw = self.data[self.pos:end]
        self.pos = end + 2
        return text(raw)

    def sz_or_ord(self):
        """None for 0x0000, an int for 0xFFFF + ordinal, otherwise the string."""
        first, = struct.unpack("<H", self.data[self.pos:self.pos + 2]) if self.pos + 2 <= len(self.data) else (1,)
        if first == 0:
            self.pos += 2
            return None
        if first == 0xFFFF:
            self.pos += 2
            return self.take("<H")[0]
        return self.string()

    def align(self, size: int = 4) -> bytes:
        """Consume the padding up to the next multiple of size (or the end of the data)."""
        return self.raw(min((-self.pos) % size, len(self.data) - self.pos))


def text(raw: bytes):
    try:
        return raw.decode("utf-16-le")
    except UnicodeDecodeError:
        return {"utf16le": raw.hex()}


def string(value) -> bytes:
    if isinstance(value, dict):
        return bytes.fromhex(value["utf16le"]) + b"\0\0"
    return value.encode("utf-16-le") + b"\0\0"


def sz_or_ord(value) -> bytes:
    if value is None or value == "":
        return b"\0\0"
    if isinstance(value, int):
        return struct.pack("<HH", 0xFFFF, value)
    return string(value)


def padding(raw: bytes) -> str | None:
    """The padding to record: its hex when the original padding was not all zeros, else None."""
    return raw.hex() if raw.strip(b"\0") else None


def pad(out: bytearray, recorded: str | None, size: int = 4) -> None:
    """Append alignment padding: the recorded bytes, else zeros up to the next multiple of size."""
    out += bytes.fromhex(recorded) if recorded is not None else bytes((-len(out)) % size)
