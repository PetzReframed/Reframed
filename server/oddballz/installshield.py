"""InstallShield 3 archives (NAME.Z, or NAME.1, NAME.2, ... when split over volumes) and the PKWARE Data Compression
Library "explode" decoder their files are packed with.

A volume is a 255-byte header, the packed files one after another, a directory table and a file table. Every volume
of a split archive carries the whole table of contents; a file that spans volumes continues right after the next
volume's header. Layout facts were established on the Oddballz disk (the docs' oddballz/scope-and-assets.md gives the fields and
what was checked); the reader refuses anything it does not recognise instead of guessing.

The bytes are untrusted: counts and sizes are bounded, every offset is checked, the decoder stops at the size the
table declares, and a path that is absolute, has a drive or climbs with ".." is refused. Nothing is written here.
"""

from __future__ import annotations

from dataclasses import dataclass
import struct

SIGNATURE = b"\x13\x5d\x65\x8c"
HEADER = 255
MAX_VOLUME = 64 << 20   # bytes of one volume file
MAX_VOLUMES = 16
MAX_FILES = 4096        # files in one archive
MAX_FILE = 64 << 20     # unpacked bytes of one file
MAX_TOTAL = 256 << 20   # unpacked bytes of one archive
END_OF_STREAM = 519     # the copy length that ends an exploded stream


class ArchiveError(ValueError):
    """Not an InstallShield 3 archive this reader understands, or one that is damaged."""


# --- explode ----------------------------------------------------------------------------------------------------------
# A stream is two bytes (0 = literals as plain bytes, 1 = literals in a fixed prefix code; 4, 5 or 6 = the low bits of
# a distance) and then bits, least significant first: 0 + a literal, or 1 + a length code + a distance code. The three
# prefix codes are fixed; their code lengths per symbol are below, as the published description of the format gives
# them (the docs' oddballz/scope-and-assets.md names it). Codes are canonical, sent most significant bit first and inverted.

LENGTH_BITS = (2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 5, 6, 6, 6, 7, 7)
LENGTH_BASE = (3, 2, 4, 5, 6, 7, 8, 9, 10, 12, 16, 24, 40, 72, 136, 264)
LENGTH_EXTRA = (0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8)
DISTANCE_BITS = (2,) + (4,) * 2 + (5,) * 4 + (6,) * 15 + (7,) * 26 + (8,) * 16
# Code length of each literal byte value, 0 to 255 (32 per line).
LITERAL_BITS = (
    11, 12, 12, 12, 12, 12, 12, 12, 12, 8, 7, 12, 12, 7, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 13, 12, 12, 12, 12, 12,
    4, 10, 8, 12, 10, 12, 10, 8, 7, 7, 8, 9, 7, 6, 7, 8, 7, 6, 7, 7, 7, 7, 8, 7, 7, 8, 8, 12, 11, 7, 9, 11,
    12, 6, 7, 6, 6, 5, 7, 8, 8, 6, 11, 9, 6, 7, 6, 6, 7, 11, 6, 6, 6, 7, 9, 8, 9, 9, 11, 8, 11, 9, 12, 8,
    12, 5, 6, 6, 6, 5, 6, 6, 6, 5, 11, 7, 5, 6, 5, 5, 6, 10, 5, 5, 5, 5, 8, 7, 8, 8, 10, 11, 11, 12, 12, 12,
    13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13,
    13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12,
    12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12,
    13, 12, 13, 13, 13, 12, 13, 13, 13, 12, 13, 13, 13, 13, 12, 13, 13, 13, 12, 12, 12, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13,
)


def code_table(bits: tuple) -> tuple[list, int]:
    """(table, width) of a canonical prefix code given by its code lengths: table[the next width stream bits, taken
    least significant first] = (symbol, code length)."""
    width = max(bits)
    if sum(1 << (width - length) for length in bits) != 1 << width:
        raise ArchiveError("prefix code is not complete")
    table, code, previous = [None] * (1 << width), 0, 0
    for length, symbol in sorted((length, symbol) for symbol, length in enumerate(bits)):
        code <<= length - previous
        previous = length
        inverted = ~code & ((1 << length) - 1)
        reversed_code = int(format(inverted, f"0{length}b")[::-1], 2)
        for fill in range(1 << (width - length)):
            table[reversed_code | fill << length] = (symbol, length)
        code += 1
    return table, width


_LENGTHS, _LENGTH_WIDTH = code_table(LENGTH_BITS)
_DISTANCES, _DISTANCE_WIDTH = code_table(DISTANCE_BITS)
_LITERALS, _LITERAL_WIDTH = code_table(LITERAL_BITS)


def explode(data: bytes, limit: int) -> tuple[bytes, int]:
    """(the unpacked bytes, the packed bytes used) of one exploded stream. limit is the largest output accepted:
    a stream that would give more is refused, as is one that ends before its end code."""
    if len(data) < 4:
        raise ArchiveError("packed stream is too short")
    coded, low_bits = data[0], data[1]
    if coded not in (0, 1) or low_bits not in (4, 5, 6):
        raise ArchiveError(f"packed stream header {coded}, {low_bits} is not an exploded stream")
    out = bytearray()
    position, size, buffer, held = 2, len(data), 0, 0
    low_mask = (1 << low_bits) - 1
    while True:
        while held < 32 and position < size:
            buffer |= data[position] << held
            held += 8
            position += 1
        if held < 1:
            raise ArchiveError("packed stream ends before its end code")
        if not buffer & 1:
            if coded:
                symbol, used = _LITERALS[(buffer >> 1) & ((1 << _LITERAL_WIDTH) - 1)]
                used += 1
            else:
                symbol, used = (buffer >> 1) & 255, 9
            buffer >>= used
            held -= used
            if held < 0:
                raise ArchiveError("packed stream ends inside a literal")
            out.append(symbol)
            if len(out) > limit:
                raise ArchiveError("packed stream unpacks to more than its declared size")
            continue
        symbol, used = _LENGTHS[(buffer >> 1) & ((1 << _LENGTH_WIDTH) - 1)]
        buffer >>= used + 1
        held -= used + 1
        extra = LENGTH_EXTRA[symbol]
        length = LENGTH_BASE[symbol] + (buffer & ((1 << extra) - 1))
        buffer >>= extra
        held -= extra
        if held < 0:
            raise ArchiveError("packed stream ends inside a length")
        if length == END_OF_STREAM:
            break
        while held < 24 and position < size:
            buffer |= data[position] << held
            held += 8
            position += 1
        symbol, used = _DISTANCES[buffer & ((1 << _DISTANCE_WIDTH) - 1)]
        buffer >>= used
        held -= used
        low = 2 if length == 2 else low_bits
        distance = (symbol << low | buffer & ((1 << low) - 1)) + 1
        buffer >>= low
        held -= low
        if held < 0:
            raise ArchiveError("packed stream ends inside a distance")
        start = len(out) - distance
        if start < 0:
            raise ArchiveError("packed stream copies from before its start")
        if len(out) + length > limit:
            raise ArchiveError("packed stream unpacks to more than its declared size")
        if distance >= length:
            out += out[start:start + length]
        else:
            for index in range(length):
                out.append(out[start + index])
    return bytes(out), position - held // 8


# --- archives ---------------------------------------------------------------------------------------------------------

@dataclass(frozen=True)
class Member:
    """One file of an archive."""
    path: str            # with "/" separators, as the archive spells it: "EGGZ/WALRET/WALRET.ODD"
    size: int            # unpacked bytes
    packed: int          # packed bytes
    offset: int          # where its packed bytes start in its first volume
    first_volume: int    # 1-based; 1 for an archive that is not split
    last_volume: int
    modified: str        # the DOS date and time of the entry, ISO form
    attributes: int


def _dos_time(date: int, time: int) -> str:
    return "%04d-%02d-%02dT%02d:%02d:%02d" % (1980 + (date >> 9), date >> 5 & 15, date & 31,
                                              time >> 11, time >> 5 & 63, (time & 31) * 2)


def safe_path(folder: str, name: str) -> str:
    """The archive's own spelling of a member path with "/" separators; ArchiveError for one that could leave the
    folder it is unpacked into or that Windows would not take as a plain relative path."""
    parts = [part for part in folder.replace("\\", "/").split("/") if part] + [name]
    for part in parts:
        if (part in (".", "..") or not part.strip(" .") or any(ord(char) < 32 or char in '\\/:*?"<>|' for char in part)
                or part != part.strip(" ") or part.endswith(".")):
            raise ArchiveError(f"unsafe path in the archive: {folder!r} {name!r}")
    return "/".join(parts)


def is_archive(data: bytes) -> bool:
    return len(data) >= HEADER and data[:4] == SIGNATURE


def _header(data: bytes) -> dict:
    if len(data) > MAX_VOLUME:
        raise ArchiveError("volume is larger than this reader accepts")
    if not is_archive(data):
        raise ArchiveError("not an InstallShield 3 archive")
    files, = struct.unpack_from("<H", data, 0x0C)
    packed_total, unpacked_total = struct.unpack_from("<II", data, 0x12)
    volume = data[0x1F]
    split_from, continued_to, dir_offset, dir_size = struct.unpack_from("<IIII", data, 0x21)
    folders, = struct.unpack_from("<H", data, 0x31)
    file_offset, file_size = struct.unpack_from("<II", data, 0x33)
    if files > MAX_FILES or folders > MAX_FILES or unpacked_total > MAX_TOTAL:
        raise ArchiveError("archive declares more than this reader accepts")
    if dir_offset < HEADER or dir_offset + dir_size != file_offset or file_offset + file_size != len(data):
        raise ArchiveError("table of contents does not end the volume")
    return {"files": files, "folders": folders, "packed": packed_total, "unpacked": unpacked_total, "volume": volume,
            "continuedTo": continued_to, "splitFrom": split_from, "directory": dir_offset, "fileTable": file_offset}


def _contents(data: bytes, head: dict) -> list:
    folders, position = [], head["directory"]
    for _ in range(head["folders"]):
        if position + 6 > head["fileTable"]:
            raise ArchiveError("directory table is truncated")
        count, size, length = struct.unpack_from("<HHH", data, position)
        if size < 6 + length or position + size > head["fileTable"]:
            raise ArchiveError("directory entry runs past its table")
        folders.append((data[position + 6:position + 6 + length].decode("cp1252"), count))
        position += size
    if position != head["fileTable"] or sum(count for _, count in folders) != head["files"]:
        raise ArchiveError("directory table does not match the header")
    members = []
    for _ in range(head["files"]):
        if position + 30 > len(data):
            raise ArchiveError("file table is truncated")
        (last, folder, size, packed, offset, date, time, attributes, entry, _, _, first,
         length) = struct.unpack_from("<BHIIIHHIHHBBB", data, position)
        if entry != 30 + length + 13 or position + entry > len(data) or data[position + 30 + length]:
            raise ArchiveError("file entry has an unexpected shape")
        if folder >= len(folders) or size > MAX_FILE:
            raise ArchiveError("file entry names no directory or is larger than this reader accepts")
        name = data[position + 30:position + 30 + length].decode("cp1252")
        members.append(Member(safe_path(folders[folder][0], name), size, packed, offset, max(first, 1), max(last, 1),
                              _dos_time(date, time), attributes))
        position += entry
    if position != len(data):
        raise ArchiveError("file table does not end the volume")
    if len({member.path.lower() for member in members}) != len(members):
        raise ArchiveError("two files of the archive have the same path")
    if sum(member.size for member in members) != head["unpacked"]:
        raise ArchiveError("file sizes do not add up to the header's total")
    return members


class Archive:
    """An archive given as its volumes' bytes in volume order (one for NAME.Z)."""

    def __init__(self, volumes: list):
        if not 1 <= len(volumes) <= MAX_VOLUMES:
            raise ArchiveError("an archive has 1 to 16 volumes")
        self.volumes = [bytes(volume) for volume in volumes]
        self.heads = [_header(volume) for volume in self.volumes]
        self.members = _contents(self.volumes[0], self.heads[0])
        for number, (volume, head) in enumerate(zip(self.volumes, self.heads), 1):
            if len(self.volumes) > 1 and head["volume"] != number:
                raise ArchiveError(f"volume {number} says it is volume {head['volume']}")
            if number > 1 and _contents(volume, head) != self.members:
                raise ArchiveError("volumes disagree about the table of contents")
        for member in self.members:
            if not 1 <= member.first_volume <= member.last_volume <= len(self.volumes):
                raise ArchiveError(f"{member.path} lies in a volume that was not given")

    def packed(self, member: Member) -> bytes:
        """A member's packed bytes, joined across the volumes it spans."""
        first = member.first_volume - 1
        end = self.heads[first]["directory"]
        if member.offset < HEADER or member.offset > end:
            raise ArchiveError(f"{member.path} starts outside its volume's data")
        if member.first_volume == member.last_volume:
            if member.offset + member.packed > end:
                raise ArchiveError(f"{member.path} runs into the table of contents")
            return self.volumes[first][member.offset:member.offset + member.packed]
        parts = [self.volumes[first][member.offset:end]]
        need = member.packed - len(parts[0])
        for index in range(first + 1, member.last_volume):
            take = min(need, self.heads[index]["directory"] - HEADER)
            if index == member.last_volume - 1 and self.heads[index]["continuedTo"] not in (0, HEADER + take):
                raise ArchiveError(f"{member.path} does not end where its last volume says")
            parts.append(self.volumes[index][HEADER:HEADER + take])
            need -= take
        if need:
            raise ArchiveError(f"{member.path} is short by {need} packed bytes")
        return b"".join(parts)

    def read(self, member: Member) -> bytes:
        """A member's bytes. The stream must give exactly the declared size and use exactly its packed bytes."""
        packed = self.packed(member)
        data, used = explode(packed, member.size)
        if len(data) != member.size or used != len(packed):
            raise ArchiveError(f"{member.path} unpacks to {len(data)} of {member.size} bytes "
                               f"from {used} of {len(packed)} packed bytes")
        return data
