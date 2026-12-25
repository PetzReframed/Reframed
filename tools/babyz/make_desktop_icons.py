"""Package the Babyz icon in the Petz desktop frames.

Run python -m tools.babyz.make_desktop_icons from the repository root.
"""
import struct
import zlib

from tools.oddballz.make_desktop_icons import desktop_icons as framed_desktop_icons
from tools.oddballz.make_site_icons import ROOT, SIZE

SOURCE = ROOT / 'web' / 'babyz' / 'icons' / 'icon-32.png'


def icon_rgba(data: bytes) -> bytes:
    """Decode the unfiltered 32 x 32 RGBA PNG written by tools/babyz/make_site_icons.py."""
    if data[:8] != b'\x89PNG\r\n\x1a\n':
        raise ValueError('Expected a PNG icon')
    chunks, offset = [], 8
    while offset < len(data):
        size, tag = struct.unpack_from('>I4s', data, offset)
        body = data[offset + 8:offset + 8 + size]
        if zlib.crc32(tag + body) != struct.unpack_from('>I', data, offset + 8 + size)[0]:
            raise ValueError('Corrupt PNG chunk')
        chunks.append((tag, body))
        offset += 12 + size
    if [tag for tag, _ in chunks] != [b'IHDR', b'IDAT', b'IEND']:
        raise ValueError('Unexpected PNG structure')
    width, height, depth, colour, compression, filtering, interlace = struct.unpack('>IIBBBBB', chunks[0][1])
    if (width, height, depth, colour, compression, filtering, interlace) != (SIZE, SIZE, 8, 6, 0, 0, 0):
        raise ValueError('Expected a 32 x 32 8-bit RGBA PNG')
    rows = zlib.decompress(chunks[1][1])
    stride = 1 + 4 * SIZE
    if len(rows) != stride * SIZE or any(rows[y * stride] for y in range(SIZE)):
        raise ValueError('Expected unfiltered PNG rows')
    return b''.join(rows[y * stride + 1:(y + 1) * stride] for y in range(SIZE))


def desktop_icons(rgba: bytes) -> dict[str, bytes]:
    return {name.replace('oddballz.', 'babyz.', 1): data for name, data in framed_desktop_icons(rgba).items()}


if __name__ == '__main__':
    for name, data in desktop_icons(icon_rgba(SOURCE.read_bytes())).items():
        (ROOT / 'desktop' / 'icons' / name).write_bytes(data)
