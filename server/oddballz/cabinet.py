"""Microsoft cabinet files (signature "MSCF", format version 1.3), as the downloadable Oddballz eggs (.esp) come.

Written from the format's public description (Microsoft's cabinet file format specification; the docs' oddballz/scope-and-assets.md
names it): a header (CFHEADER), one entry per folder (CFFOLDER), one per file (CFFILE), then each folder's data blocks
(CFDATA). A folder is one compressed stream cut into blocks; its files lie in it one after another. With MSZIP each
block holds "CK" and a deflate stream of at most 32,768 bytes of output whose copies may reach back into the earlier
blocks of the same folder, so each block is inflated with the last 32 KiB of the folder's output as its dictionary.

Only what these cabinets use is read: one whole cabinet (not part of a set), MSZIP. Every other compression type is
refused by name. The layout must be the one cabinet writers produce: header, folders, files, then every folder's
blocks in folder order, covering the file exactly; the files of a folder fill it exactly, in table order.

The bytes are untrusted: counts and sizes are bounded, every offset is checked, a block's checksum is verified when
one is stored, each block may give no more than its declared size, and a path that is absolute, has a drive or climbs
with ".." is refused. Nothing is written or run here (the cabinet's "run after extraction" attribute is only read).
"""

from __future__ import annotations

from dataclasses import dataclass
from functools import reduce
from operator import xor
import struct
import zlib

from server.oddballz.installshield import ArchiveError, _dos_time, safe_path

SIGNATURE = b"MSCF"
HEADER = 36             # CFHEADER without its optional parts
MAX_CABINET = 64 << 20  # bytes of one cabinet file
MAX_FOLDERS = 64
MAX_FILES = 4096
MAX_FILE = 64 << 20     # unpacked bytes of one file
MAX_TOTAL = 256 << 20   # unpacked bytes of one cabinet
BLOCK = 32768           # the most a data block may unpack to
MAX_PACKED = BLOCK + 6144  # the most a data block may hold
MAX_NAME = 256
PREVIOUS, NEXT, RESERVE = 1, 2, 4  # header flags: continues a cabinet, is continued, has reserved areas
MSZIP = 1
COMPRESSION = {0: "none", 1: "MSZIP", 2: "Quantum", 3: "LZX"}  # typeCompress & 0x000F
NAME_IS_UTF8 = 0x80     # file attribute; 0x40 is "run after extraction", 0x01 read-only, 0x02 hidden, 0x04 system,
                        # 0x20 archive


class CabinetError(ValueError):
    """Not a cabinet this reader understands, or one that is damaged."""


@dataclass(frozen=True)
class Folder:
    """One folder of a cabinet: where its first data block is, how many blocks it has, its typeCompress."""
    first: int
    blocks: int
    compression: int


@dataclass(frozen=True)
class Member:
    """One file of a cabinet."""
    path: str          # with "/" separators, as the cabinet spells it: "GRINNZ.ODx"
    size: int          # unpacked bytes
    offset: int        # where it starts in its folder's unpacked bytes
    folder: int        # index of its folder
    modified: str      # the DOS date and time of the entry, ISO form
    attributes: int


@dataclass(frozen=True)
class Block:
    """One data block: where it starts in the cabinet, its stored checksum (0 = none), its packed bytes, the number
    of bytes it unpacks to."""
    offset: int
    checksum: int
    data: bytes
    unpacked: int


def checksum(data: bytes, seed: int = 0) -> int:
    """The cabinet checksum of data: the exclusive or of seed and every whole 32-bit little-endian word of data; the
    one, two or three bytes left over form a last word with the first of them most significant."""
    whole = len(data) // 4
    value = reduce(xor, struct.unpack_from(f"<{whole}I", data), seed)
    return value ^ int.from_bytes(data[4 * whole:], "big")


def _string(data: bytes, at: int, end: int, what: str) -> tuple[bytes, int]:
    """(a NUL-ended string's bytes, where the next field starts); it must end before end."""
    stop = data.find(b"\0", at, min(end, at + MAX_NAME + 1))
    if stop < 0:
        raise CabinetError(f"{what} has no end within its table")
    return data[at:stop], stop + 1


def is_cabinet(data: bytes) -> bool:
    return len(data) >= HEADER and data[:4] == SIGNATURE


class Cabinet:
    """A cabinet given as its bytes. folders, members, blocks and the number of bytes they unpack to (unpacked) are read
    from its tables; read() unpacks a file."""

    def __init__(self, data: bytes):
        if len(data) > MAX_CABINET:
            raise CabinetError("cabinet is larger than this reader accepts")
        if not is_cabinet(data):
            raise CabinetError("not a Microsoft cabinet")
        self.data = data = bytes(data)
        (reserved1, size, reserved2, files_at, reserved3, minor, major, folders, files, flags, self.set_id,
         self.number) = struct.unpack_from("<IIIIIBBHHHHH", data, 4)
        if (major, minor) != (1, 3):
            raise CabinetError(f"cabinet format version {major}.{minor} is not 1.3")
        if size != len(data):
            raise CabinetError(f"cabinet says it has {size} bytes and has {len(data)}")
        if reserved1 or reserved2 or reserved3:
            raise CabinetError("a reserved header field is not zero")
        if flags & ~(PREVIOUS | NEXT | RESERVE):
            raise CabinetError(f"header flags 0x{flags:04X} are not ones this reader knows")
        if flags & (PREVIOUS | NEXT):
            raise CabinetError("cabinet is part of a set (it continues or is continued by another): not read")
        if not 1 <= folders <= MAX_FOLDERS or files > MAX_FILES:
            raise CabinetError(f"cabinet declares {folders} folders and {files} files, more than this reader accepts")
        at, self.reserve = HEADER, (b"", 0, 0)
        if flags & RESERVE:
            if at + 4 > len(data):
                raise CabinetError("header's reserved-area sizes run past the cabinet")
            header_reserve, folder_reserve, block_reserve = struct.unpack_from("<HBB", data, at)
            if header_reserve > 60000 or at + 4 + header_reserve > len(data):
                raise CabinetError("header's reserved area runs past the cabinet")
            self.reserve = (data[at + 4:at + 4 + header_reserve], folder_reserve, block_reserve)
            at += 4 + header_reserve
        folder_reserve, block_reserve = self.reserve[1], self.reserve[2]
        self.folders = []
        for _ in range(folders):
            if at + 8 + folder_reserve > len(data):
                raise CabinetError("folder table runs past the cabinet")
            first, blocks, compression = struct.unpack_from("<IHH", data, at)
            if compression != MSZIP:
                name = COMPRESSION.get(compression & 0x000F, f"type {compression & 0x000F}")
                raise CabinetError(f"folder {len(self.folders)} is compressed with {name} (0x{compression:04X}); "
                                   "this reader takes MSZIP only")
            if not blocks:
                raise CabinetError(f"folder {len(self.folders)} has no data blocks")
            self.folders.append(Folder(first, blocks, compression))
            at += 8 + folder_reserve
        if files_at != at:
            raise CabinetError("file table does not follow the folder table")
        self.members = []
        for _ in range(files):
            if at + 16 > len(data):
                raise CabinetError("file table runs past the cabinet")
            size, offset, folder, date, time, attributes = struct.unpack_from("<IIHHHH", data, at)
            raw, at = _string(data, at + 16, len(data), "a file name")
            if folder >= len(self.folders):
                raise CabinetError(f"a file entry names folder 0x{folder:04X}, which this cabinet does not hold "
                                   "(0xFFFD to 0xFFFF are files that span cabinets)")
            if size > MAX_FILE:
                raise CabinetError("a file is larger than this reader accepts")
            try:
                parts = raw.decode("utf-8" if attributes & NAME_IS_UTF8 else "cp1252").replace("\\", "/").split("/")
                if not all(parts):  # absolute ("\name"), or an empty part
                    raise ArchiveError("empty path part")
                path = safe_path("/".join(parts[:-1]), parts[-1])
            except (UnicodeDecodeError, ArchiveError) as error:
                raise CabinetError(f"unsafe or unreadable file name in the cabinet: {raw!r}") from error
            self.members.append(Member(path, size, offset, folder, _dos_time(date, time), attributes))
        if len({member.path.lower() for member in self.members}) != len(self.members):
            raise CabinetError("two files of the cabinet have the same path")
        self.blocks, self.unpacked = [], 0
        for number, folder in enumerate(self.folders):
            if folder.first != at:
                raise CabinetError(f"folder {number}'s data does not start where the tables or the previous folder end")
            found, total = [], 0
            for _ in range(folder.blocks):
                if at + 8 + block_reserve > len(data):
                    raise CabinetError(f"a data block of folder {number} runs past the cabinet")
                stored, packed, unpacked = struct.unpack_from("<IHH", data, at)
                start = at + 8 + block_reserve
                if not 0 < unpacked <= BLOCK or not 0 < packed <= MAX_PACKED or start + packed > len(data):
                    raise CabinetError(f"a data block of folder {number} declares {packed} packed and {unpacked} "
                                       "unpacked bytes, outside what a whole block may hold")
                found.append(Block(at, stored, data[start:start + packed], unpacked))
                total += unpacked
                at = start + packed
            self.unpacked += total
            if self.unpacked > MAX_TOTAL:
                raise CabinetError("cabinet unpacks to more than this reader accepts")
            members = [member for member in self.members if member.folder == number]
            ends = [0] + [member.offset + member.size for member in members]
            if any(member.offset != end for member, end in zip(members, ends)) or ends[-1] != total:
                raise CabinetError(f"the files of folder {number} do not fill its {total} unpacked bytes in order")
            self.blocks.append(found)
        if at != len(data):
            raise CabinetError(f"{len(data) - at} bytes follow the last data block")

    def verify(self, block: Block) -> None:
        """CabinetError unless a stored checksum (not 0) is the one of the block's packed bytes, then of its size fields
        and reserved area."""
        if block.checksum:
            fields = self.data[block.offset + 4:block.offset + 8 + self.reserve[2]]
            if checksum(fields, checksum(block.data)) != block.checksum:
                raise CabinetError(f"the data block at byte {block.offset} fails its checksum")

    def unpack(self, number: int) -> bytes:
        """A folder's unpacked bytes: every block checked and inflated with the folder's output so far as dictionary."""
        out = bytearray()
        for block in self.blocks[number]:
            self.verify(block)
            if block.data[:2] != b"CK":
                raise CabinetError(f"the data block at byte {block.offset} is not an MSZIP block (no \"CK\")")
            history = bytes(out[-BLOCK:])
            inflate = zlib.decompressobj(-15, zdict=history) if history else zlib.decompressobj(-15)
            try:
                piece = inflate.decompress(block.data[2:], block.unpacked + 1)
            except zlib.error as error:
                raise CabinetError(f"the data block at byte {block.offset} does not inflate: {error}") from error
            if len(piece) != block.unpacked or not inflate.eof or inflate.unconsumed_tail or inflate.unused_data:
                raise CabinetError(f"the data block at byte {block.offset} does not give exactly its {block.unpacked} "
                                   "bytes from exactly its packed bytes")
            out += piece
        return bytes(out)

    def read(self, member: Member) -> bytes:
        """A file's bytes, from its folder unpacked whole."""
        if member not in self.members:
            raise CabinetError(f"{member.path} is not a file of this cabinet")
        folder = self.unpack(member.folder)
        return folder[member.offset:member.offset + member.size]

    def files(self) -> dict:
        """{path: bytes} of every file, each folder unpacked once."""
        folders = {number: self.unpack(number) for number in sorted({member.folder for member in self.members})}
        return {member.path: folders[member.folder][member.offset:member.offset + member.size] for member in self.members}
