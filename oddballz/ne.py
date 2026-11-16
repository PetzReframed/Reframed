"""16-bit Windows "New Executable" (NE) modules: header, segment table and resources.

Every Oddballz program and library is an NE module; the libraries and the eggs (.ODD, .ODX) hold only resources.
A resource's place and length are stored in alignment units (512 bytes in every Oddballz module), so a resource is
padded to that unit and its true length comes from its own format. Custom resource types are numbered; the module's
NAMETABLE resource (type 15) gives the type names and resource names ("WAV", "BIRD2") the game asks for.

The bytes are untrusted: every table and every resource must lie inside the file, and counts are bounded.
"""

from __future__ import annotations

from dataclasses import dataclass
import struct

RT_NAMETABLE = 15
MAX_SEGMENTS = 255
MAX_RESOURCES = 16384


class NeError(ValueError):
    """Not an NE module this reader understands, or one that is damaged."""


@dataclass(frozen=True)
class Segment:
    number: int   # 1-based
    offset: int   # in the file; 0 when the segment has no data in the file
    size: int     # bytes in the file
    flags: int
    allocate: int

    @property
    def is_data(self) -> bool:
        return bool(self.flags & 1)


@dataclass
class Resource:
    type_id: int        # as stored: bit 15 set = a number, else the offset of a name
    name_id: int
    type: int | str     # a number (2 = RT_BITMAP), or the name the table or the NAMETABLE gives ("WAV")
    name: int | str
    offset: int         # in the file
    size: int           # padded, as the table records it
    flags: int


def nametable(data: bytes) -> list:
    """The records of a NAMETABLE resource: (type id, resource id, type name, resource name). Each record is a
    16-bit length, the two ids as the resource table stores them (bit 15 may be clear), and two NUL-ended names;
    a zero length ends the table. An empty name leaves the number in place."""
    records, position = [], 0
    while position + 2 <= len(data):
        length, = struct.unpack_from("<H", data, position)
        if not length:
            break
        if length < 8 or position + length > len(data):
            raise NeError("NAMETABLE record runs past its resource")
        type_id, name_id = struct.unpack_from("<HH", data, position + 2)
        names = data[position + 6:position + length].split(b"\0")
        if len(names) != 3 or names[2]:
            raise NeError("NAMETABLE record does not hold two NUL-ended names")
        records.append((type_id, name_id, names[0].decode("cp1252"), names[1].decode("cp1252")))
        position += length
    return records


def nametable_bytes(records: list) -> bytes:
    """The NAMETABLE resource of these records, with its closing zero length: the inverse of nametable()."""
    out = bytearray()
    for type_id, name_id, type_name, name in records:
        body = type_name.encode("cp1252") + b"\0" + name.encode("cp1252") + b"\0"
        out += struct.pack("<HHH", 6 + len(body), type_id, name_id) + body
    return bytes(out) + b"\0\0"


class Module:
    """An NE module read from its bytes."""

    def __init__(self, data: bytes):
        self.data = data
        try:
            self._read()
        except (struct.error, IndexError) as error:
            raise NeError(f"NE module is truncated ({error})") from error

    def _text(self, offset: int) -> str:
        length = self.data[offset]
        if offset + 1 + length > len(self.data):
            raise NeError("name runs past the end of the module")
        return self.data[offset + 1:offset + 1 + length].decode("cp1252")

    def _read(self) -> None:
        data = self.data
        if data[:2] != b"MZ" or len(data) < 0x40:
            raise NeError("no MZ header")
        base, = struct.unpack_from("<I", data, 0x3C)
        if base + 0x40 > len(data) or data[base:base + 2] != b"NE":
            raise NeError("not an NE module")
        self.header_offset = base
        self.flags, = struct.unpack_from("<H", data, base + 0x0C)
        segment_count, = struct.unpack_from("<H", data, base + 0x1C)
        segment_table, resource_table, resident = (base + value for value in struct.unpack_from("<HHH", data, base + 0x22))
        nonresident, = struct.unpack_from("<I", data, base + 0x2C)
        nonresident_size, = struct.unpack_from("<H", data, base + 0x20)
        self.shift = struct.unpack_from("<H", data, base + 0x32)[0] or 9
        if segment_count > MAX_SEGMENTS or self.shift > 16:
            raise NeError("segment count or alignment is out of range")
        self.segments = []
        for index in range(segment_count):
            sector, length, flags, allocate = struct.unpack_from("<HHHH", data, segment_table + 8 * index)
            size = (length or 0x10000) if sector else 0
            if (sector << self.shift) + size > len(data):
                raise NeError(f"segment {index + 1} lies outside the module")
            self.segments.append(Segment(index + 1, sector << self.shift, size, flags, allocate or 0x10000))
        self.name = self._text(resident) if data[resident] else ""
        self.description = self._text(nonresident) if nonresident_size and data[nonresident] else ""
        self.resources = self._resources(resource_table) if resource_table != resident else []
        self.names = []
        for resource in self.resources:
            if resource.type == RT_NAMETABLE:
                self.names += nametable(self.resource_bytes(resource))
        named = {(type_id & 0x7FFF, name_id & 0x7FFF): (type_name, name) for type_id, name_id, type_name, name in self.names}
        for resource in self.resources:
            if resource.type_id & 0x8000 and resource.name_id & 0x8000:
                type_name, name = named.get((resource.type_id & 0x7FFF, resource.name_id & 0x7FFF), ("", ""))
                resource.type = type_name or resource.type
                resource.name = name or resource.name

    def _resources(self, table: int) -> list:
        data = self.data
        shift, = struct.unpack_from("<H", data, table)
        if shift > 16:
            raise NeError("resource alignment is out of range")
        self.resource_shift = shift
        found, position = [], table + 2
        while True:
            type_id, count = struct.unpack_from("<HH", data, position)
            if not type_id:
                break
            position += 8
            kind = type_id & 0x7FFF if type_id & 0x8000 else self._text(table + type_id)
            for _ in range(count):
                offset, length, flags, name_id = struct.unpack_from("<HHHH", data, position)
                position += 12
                if (offset << shift) + (length << shift) > len(data):
                    raise NeError("resource lies outside the module")
                name = name_id & 0x7FFF if name_id & 0x8000 else self._text(table + name_id)
                found.append(Resource(type_id, name_id, kind, name, offset << shift, length << shift, flags))
                if len(found) > MAX_RESOURCES:
                    raise NeError("more resources than this reader accepts")
        return found

    def resource_bytes(self, resource: Resource) -> bytes:
        """The resource as the module stores it, padding included."""
        return self.data[resource.offset:resource.offset + resource.size]
