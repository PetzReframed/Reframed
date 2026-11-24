"""Synthetic Oddballz inputs for the tests: packed streams, InstallShield 3 archives, Microsoft cabinets and NE modules
made here from nothing, so the reader tests need neither the original disk, nor the downloadable eggs, nor
resources/oddballz/."""

from __future__ import annotations

import functools
import struct
import zlib

from server.oddballz.installshield import DISTANCE_BITS, HEADER, LENGTH_BASE, LENGTH_BITS, LENGTH_EXTRA, LITERAL_BITS, SIGNATURE


class Bits:
    """A bit stream written least significant bit first."""

    def __init__(self):
        self.value, self.count = 0, 0

    def put(self, value: int, count: int) -> None:
        self.value |= value << self.count
        self.count += count

    def bytes(self) -> bytes:
        return self.value.to_bytes((self.count + 7) // 8, "little")


def codes(bits: tuple) -> dict:
    """{symbol: (the code as the stream carries it, its length)} of a canonical prefix code given by its lengths:
    codes count up in (length, symbol) order and are sent most significant bit first and inverted."""
    found, code, previous = {}, 0, 0
    for length, symbol in sorted((length, symbol) for symbol, length in enumerate(bits)):
        code <<= length - previous
        previous = length
        inverted = ~code & ((1 << length) - 1)
        found[symbol] = (int(format(inverted, f"0{length}b")[::-1], 2), length)
        code += 1
    return found


LENGTH_CODES, DISTANCE_CODES, LITERAL_CODES = codes(LENGTH_BITS), codes(DISTANCE_BITS), codes(LITERAL_BITS)


def pack(tokens: list, coded: bool = False, low_bits: int = 6, end: bool = True) -> bytes:
    """An exploded stream of tokens: an int is a literal byte, (length, distance) a copy of length bytes from distance
    bytes back (length 2 to 518, distance from 1)."""
    out = Bits()
    for token in tokens:
        if isinstance(token, int):
            out.put(0, 1)
            out.put(*(LITERAL_CODES[token] if coded else (token, 8)))
            continue
        length, distance = token
        _length(out, length)
        low = 2 if length == 2 else low_bits
        out.put(*DISTANCE_CODES[distance - 1 >> low])
        out.put(distance - 1 & (1 << low) - 1, low)
    if end:
        _length(out, 519)
    return bytes([int(coded), low_bits]) + out.bytes()


def _length(out: Bits, length: int) -> None:
    symbol = max(symbol for symbol, base in enumerate(LENGTH_BASE)
                 if base <= length and length - base < 1 << LENGTH_EXTRA[symbol]) if length != 2 else 1
    out.put(1, 1)
    out.put(*LENGTH_CODES[symbol])
    out.put(length - LENGTH_BASE[symbol], LENGTH_EXTRA[symbol])


@functools.lru_cache(maxsize=None)
def implode(data: bytes, coded: bool = False, low_bits: int = 6) -> bytes:
    """data as an exploded stream: a plain matcher on three-byte starts, good enough for small test files."""
    tokens, at, seen, window = [], 0, {}, 64 << low_bits
    while at < len(data):
        best, key = (0, 0), data[at:at + 3]
        for start in seen.get(key, ())[-8:] if len(key) == 3 else ():
            length = 3
            while at + length < len(data) and length < 518 and data[start + length] == data[at + length]:
                length += 1
            if length > best[0] and at - start <= window:
                best = (length, at - start)
        tokens.append(best if best[0] else data[at])
        for index in range(at, at + max(best[0], 1)):
            seen.setdefault(data[index:index + 3], []).append(index)
        at += max(best[0], 1)
    return pack(tokens, coded, low_bits)


def archive(files: list, split: int | None = None) -> list:
    """The volumes of an InstallShield 3 archive of files [(folder, name, bytes)]. With split, two volumes: the packed
    data is cut after that many bytes, in the middle of a file when the cut falls there."""
    folders = []
    for folder, _, _ in files:
        if folder not in folders:
            folders.append(folder)
    packed = [implode(data) for _, _, data in files]
    starts, at = [], 0
    for blob in packed:
        starts.append(at)
        at += len(blob)
    stream = b"".join(packed)
    cuts = [0, len(stream)] if split is None else [0, split, len(stream)]
    volumes = []
    for number in range(len(cuts) - 1):
        first, last = cuts[number], cuts[number + 1]
        directory = b""
        for folder in folders:
            name = folder.encode("cp1252")
            count = sum(1 for item in files if item[0] == folder)
            directory += struct.pack("<HHH", count, 6 + len(name) + 1, len(name)) + name + b"\0"
        table, spans_out, spans_in = b"", 0, 0
        for (folder, name, data), blob, start in zip(files, packed, starts):
            end, placed = start + len(blob), (0, 0)  # (first volume, last volume); 0, 0 in an archive that is not split
            offset = HEADER + start
            if split is not None:
                placed = (1 if start < split else 2, 1 if end <= split else 2)
                offset -= split if placed[0] == 2 else 0
                if placed == (1, 2):
                    spans_out, spans_in = HEADER + start, HEADER + end - split
            raw = name.encode("cp1252")
            table += struct.pack("<BHIIIHHIHHBBB", placed[1], folders.index(folder), len(data), len(blob), offset,
                                 0x2164, 0x0800, 0x20, 30 + len(raw) + 13, 0, 1, placed[0], len(raw)) + raw + bytes(13)
        body = stream[first:last]
        head = bytearray(HEADER)
        head[:4] = SIGNATURE
        struct.pack_into("<H", head, 0x0C, len(files))
        struct.pack_into("<II", head, 0x12, len(stream), sum(len(data) for _, _, data in files))
        head[0x1F] = number + 1 if split is not None else 0
        struct.pack_into("<IIII", head, 0x21, spans_out if number == 0 else 0, spans_in if number == 1 else 0,
                         HEADER + len(body), len(directory))
        struct.pack_into("<H", head, 0x31, len(folders))
        struct.pack_into("<II", head, 0x33, HEADER + len(body) + len(directory), len(table))
        volumes.append(bytes(head) + body + directory + table)
    return volumes


def cabinet_checksum(data: bytes, seed: int = 0) -> int:
    """The cabinet checksum written out the long way (a second writing of server.oddballz.cabinet.checksum): every whole
    4-byte group as a little-endian word, exclusive-or'd into seed; then the 1 to 3 bytes left over as one number, the
    first of them highest."""
    value, whole = seed, len(data) - len(data) % 4
    for at in range(0, whole, 4):
        value ^= data[at] | data[at + 1] << 8 | data[at + 2] << 16 | data[at + 3] << 24
    last = 0
    for byte in data[whole:]:
        last = last << 8 | byte
    return value ^ last


def mszip(data: bytes, block: int = 32768, history: bytes = b"") -> list:
    """data as MSZIP blocks [(packed bytes, unpacked size)]: "CK" and a deflate stream per block of at most block
    bytes, each made with the last 32 KiB of what came before it (history, then the earlier blocks) as dictionary."""
    blocks = []
    for at in range(0, len(data), block):
        before = (history + data[:at])[-32768:]
        packer = zlib.compressobj(9, zlib.DEFLATED, -15, **({"zdict": before} if before else {}))
        blocks.append((b"CK" + packer.compress(data[at:at + block]) + packer.flush(), len(data[at:at + block])))
    return blocks


def cabinet(folders: list, *, reserve: tuple | None = None, checksums: bool = True, block: int = 32768, flags: int = 0,
            compression: int = 1, version: tuple = (1, 3), attributes: int = 0x20, blocks: list | None = None) -> bytes:
    """A Microsoft cabinet: folders [[(name, bytes), ...], ...], each one MSZIP stream (mszip) laid out as the format
    has it: header, folder table, file table, then each folder's data blocks. reserve = (header area, folder area size,
    block area size) sets the reserved areas. blocks replaces the blocks of each folder ([[(packed, unpacked)], ...])."""
    header_area, folder_area, block_area = reserve or (b"", 0, 0)
    blocks = blocks or [mszip(b"".join(data for _, data in folder), block) for folder in folders]
    files = b""
    for number, folder in enumerate(folders):
        at = 0
        for name, data in folder:
            files += struct.pack("<IIHHHH", len(data), at, number, 0x218A, 0x8E9A, attributes) + name.encode("cp1252") + b"\0"
            at += len(data)
    tables = 36 + (4 + len(header_area) if reserve else 0) + len(folders) * (8 + folder_area)
    data, folder_rows = b"", b""
    for found in blocks:
        folder_rows += struct.pack("<IHH", tables + len(files) + len(data), len(found), compression) + bytes(folder_area)
        for packed, size in found:
            fields = struct.pack("<HH", len(packed), size) + bytes(block_area)
            data += struct.pack("<I", cabinet_checksum(fields, cabinet_checksum(packed)) if checksums else 0) + fields + packed
    size = tables + len(files) + len(data)
    head = b"MSCF" + struct.pack("<IIIIIBBHHHHH", 0, size, 0, tables, 0, version[1], version[0], len(folders),
                                 sum(len(folder) for folder in folders), flags | (4 if reserve else 0), 0x1996, 0)
    if reserve:
        head += struct.pack("<HBB", len(header_area), folder_area, block_area) + header_area
    return head + folder_rows + files + data


def nametable(records: list) -> bytes:
    """A NAMETABLE resource: [(type id, resource id, type name, resource name)], closed by a zero length."""
    out = b""
    for type_id, name_id, type_name, name in records:
        body = type_name.encode("cp1252") + b"\0" + name.encode("cp1252") + b"\0"
        out += struct.pack("<HHH", 6 + len(body), type_id, name_id) + body
    return out + b"\0\0"


def ne_module(resources: list, segments: tuple = (b"\xcb" * 20,), shift: int = 9, name: str = "TESTMOD",
              padding: bytes = b"\0") -> bytes:
    """An NE module with these segments and resources [(type, name, bytes)], a type or name being a number or a
    string. Each resource is padded to the alignment unit with the padding byte."""
    unit = 1 << shift
    names, blocks = b"", {}
    for kind, ident, data in resources:
        blocks.setdefault(kind, []).append((ident, data))
    table_size = 2 + sum(8 + 12 * len(items) for items in blocks.values()) + 2

    def reference(value) -> int:
        nonlocal names
        if isinstance(value, int):
            return 0x8000 | value
        offset = table_size + len(names)
        names += bytes([len(value)]) + value.encode("cp1252")
        return offset

    kinds = {kind: reference(kind) for kind in blocks}
    idents = {(kind, ident): reference(ident) for kind, items in blocks.items() for ident, _ in items}
    resident = bytes([len(name)]) + name.encode("ascii") + b"\0\0\0"
    segment_table, resource_table = 0x40, 0x40 + 8 * len(segments)
    resident_at = resource_table + table_size + len(names) + 1
    headers_end = 0x40 + resident_at + len(resident)
    at = -(-headers_end // unit) * unit
    segment_rows, body = b"", b""
    for segment in segments:
        segment_rows += struct.pack("<HHHH", at >> shift, len(segment), 0x1D10, len(segment))
        body += segment + bytes(-len(segment) % unit)
        at += len(segment) + -len(segment) % unit
    table = struct.pack("<H", shift)
    for kind, items in blocks.items():
        table += struct.pack("<HHI", kinds[kind], len(items), 0)
        for ident, data in items:
            units = -(-len(data) // unit)
            table += struct.pack("<HHHHHH", at >> shift, units, 0x0C30, idents[(kind, ident)], 0, 0)
            body += data + padding * (units * unit - len(data))
            at += units * unit
    table += b"\0\0" + names + b"\0"
    header = bytearray(0x40)
    header[:2] = b"NE"
    struct.pack_into("<H", header, 0x1C, len(segments))
    struct.pack_into("<HHH", header, 0x22, segment_table, resource_table, resident_at)
    struct.pack_into("<H", header, 0x32, shift)
    dos = bytearray(0x40)
    dos[:2] = b"MZ"
    struct.pack_into("<I", dos, 0x3C, 0x40)
    front = bytes(dos) + bytes(header) + segment_rows + table + resident
    assert len(front) == headers_end
    return front + bytes(-len(front) % unit) + body
