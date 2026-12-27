"""Generate Babyz saves, names and portraits for unit tests and the built house without an installation."""
from functools import cache
from secrets import token_hex
import struct


@cache
def baby_name(role):
    return f"{role.capitalize()}-{token_hex(4)}"


# A pair with appearance WGX, the first full outfit and initial fatness 37.
TWIN_CODE = "20-rcba-aaaP-eie"


def bitmap(width: int, height: int, rows: list[bytes]) -> bytes:
    """An 8-bit bottom-up Windows bitmap with the gray palette."""
    stride = (width + 3) & ~3
    pixels = b"".join(row.ljust(stride, b"\0") for row in reversed(rows))
    palette = b"".join(bytes((index, index, index, 0)) for index in range(256))
    dib = struct.pack("<IiiHHIIiiII", 40, width, height, 1, 8, 0, len(pixels), 0, 0, 256, 0)
    start = 14 + len(dib) + len(palette)
    return struct.pack("<2sIHHI", b"BM", start + len(pixels), 0, 0, start) + dib + palette + pixels


def authored_save(brains=(99, 47, 50, 3, 4, 5, 6, 7, 12), last_meal=0, saved=1_000_000_000, portraits=1):
    """A save whose header, body checksum and portrait framing follow PetzInfo::SaveAPet."""
    header = bytearray([0xa7] * 0x435)
    name = baby_name("fed").encode("cp1252") + b"\0"
    header[2:2 + len(name)] = name
    scalars = bytearray(range(1, 75))
    struct.pack_into("<i", scalars, 50, last_meal)
    struct.pack_into("<i", scalars, 66, saved)
    block = bytes(index * 7 & 0xff for index in range(0x960))
    body = (b"pfmagic1\0" + scalars + block + struct.pack("<9i", *brains)
            + b"pfmagic1\0Linez cache with pfmagic2\0 inside a field")
    struct.pack_into("<IHH", header, 0x318, 0x0acb0002, 0, sum(body) & 0xffff)
    struct.pack_into("<H", header, 0x31c, sum(header) & 0xffff)
    portrait = struct.pack("<I", 3) + b"dib"
    return bytes(header) + body + b"pfmagic2\0" + portrait * portraits


def word(value):
    return struct.pack("<I", value)


def counted(*items):
    return word(len(items)) + b"".join(items)


def text(value):
    return word(len(value)) + value


def rows(count, width):
    return word(count) + bytes([width]) * (width * count)


# A record in the middle of the stream contains a plausible delimiter and thumbnail length.
MARKER = b"pfmagic1\0"
NOTE = b"field with pfmagic2\0" + word(3) + b"dib"
CACHES = b"[Texture List]\n\0\xaa\xcc\xbb\x03[Texture List]\r\n\0\xaa\xcc\xbb\x03"
APPEARANCE = CACHES + word(6) + bytes(4116) + counted(b"\x02\0" + text(b"item"))
GENOME = (rows(43, 15) + rows(10, 15) + rows(25, 15)) * 2
STAGES = struct.pack("<4i", 0, 1, 6, 4)
TAIL = bytes(range(13)) + rows(0, 24) + rows(2, 24) + rows(1, 24)


def body(*, dependent=b"", ancestry=b"", appearance=APPEARANCE, remembered=bytes(256)):
    # The prefix is the care fixture through its last brain. Everything after it belongs to this layout fixture.
    prefix = authored_save()[0x435:0xe0c]
    colors = word(202) + bytes(range(6)) + rows(645, 1) + rows(15, 4) + rows(645, 4) + word(0)
    words = counted(word(4) + word(3) + counted(word(7), word(2)))
    care = (bytes(9) + rows(1, 4) + rows(2, 4) + bytes(33) + rows(0, 4) * 3 + counted(word(112))
            + rows(2, 24) + rows(0, 24) + remembered)
    history = counted(word(73) + word(42) + rows(1, 4) + rows(3, 4)) + rows(2, 40)
    extra = GENOME + APPEARANCE + ancestry + bytes(5) if ancestry else b""
    keys = counted(rows(1, 4) + bytes(18)) + counted(rows(2, 4) + bytes(2))
    associations = keys + rows(2, 4) + rows(1, 4) + rows(2, 33)
    comments = text(NOTE) + text(b"") + word(9) + counted(text(b"first") + word(14), text(b"last") + word(4))
    return (prefix + colors + MARKER + appearance + words + STAGES + care
            + MARKER + bytes((1, 0, 0, bool(ancestry))) + history + GENOME + extra
            + MARKER + rows(43, 23) + rows(10, 23) + associations
            + b"pfmagic3\0" + word(14) + comments + bytes([bool(dependent)]) + dependent + TAIL)


def framed(data, portraits=1, *, code=None):
    header = bytearray(authored_save()[:0x435])
    if code is not None:
        header[0x330:0x430] = struct.pack("256s", code.encode("ascii"))
        struct.pack_into("<i", header, 0x431, 2)
    struct.pack_into("<HH", header, 0x31c, 0, sum(data) & 0xffff)
    struct.pack_into("<H", header, 0x31c, sum(header) & 0xffff)
    dib = bitmap(2, 1, [b"\x04\x02"])[14:]  # XDib writes the DIB without a BMP file header.
    return bytes(header) + data + b"pfmagic2\0" + text(dib) * portraits


def wardrobe_records(worn):
    records = bytearray(21 * 196)
    for kind, (name, art) in worn.items():
        module = fr"\Resource\Clothes\{name}.clo".encode("cp1252")
        description = fr"\Art\Sprites\Toyz\{art}\{art}.clz".encode("cp1252")
        struct.pack_into("<I64s128s", records, kind * 196, kind, module, description)
    return records


def house_save(now, *, cache=None, worn=None, energy=99, variation_seed=20):
    """A dependent, two portraits and either distinct caches or a pair with generated materials."""
    appearance = APPEARANCE
    if cache is not None:
        appearance = (cache + b"\0\xaa\xcc\xbb\x03") * 2 + word(6) + wardrobe_records(worn or {}) + counted()
    data = bytearray(body(dependent=body(), appearance=appearance))
    struct.pack_into("<ii", data, 0x43f - 0x435, 6, 2)
    struct.pack_into("<i", data, 0x470 - 0x435, now - 3600)
    # Give the baby a saved variation different from the adoption code's prefix.
    struct.pack_into("<iI", data, 0x480 - 0x435, now, variation_seed)
    struct.pack_into("<i", data, 0xde8 - 0x435, energy)
    return framed(data, 2, code="9-jdbc-daem-dgd")
