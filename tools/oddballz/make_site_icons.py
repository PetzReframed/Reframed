"""Writes the Oddballz page icons from the game's own icon, as tools/petz/make_site_icons.py does for the site icon.

The picture is the icon of ODDBALLZ.EXE in the named asset tree (resources/oddballz/loader/icons/1.ico: 32 x 32, 16
colours, with its transparency mask). Nothing is redrawn: icon-32.png holds its pixels, icon-192.png the same pixels
six times as large, favicon.ico the 32 pixel PNG.

Usage: python tools/oddballz/make_site_icons.py [--tree resources/oddballz] [--out web/oddballz/icons]
"""
from __future__ import annotations

import argparse
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from tools.petz.assets.kinds._graphics import dib_size, pixels_offset, png, read_container

SOURCE = 'loader/icons/1.ico'
SIZE = 32


def icon_pixels(ico: bytes) -> bytes:
    """The RGBA pixels (top-down rows) of the one 32 x 32, 4-bit image of an .ico file."""
    images = read_container(ico, 1)
    if len(images) != 1:
        raise ValueError('expected an icon file with one image')
    dib = images[0][1]
    width, height, planes, bits = dib_size(dib)
    start = pixels_offset(dib)
    # An icon's bitmap is twice its height: the colour rows, then the mask rows; both bottom-up, rows padded to 32 bits.
    if (width, height, planes, bits) != (SIZE, 2 * SIZE, 1, 4) or struct.unpack_from('<I', dib, 16)[0] != 0 or len(dib) != start + SIZE * 16 + SIZE * 4:
        raise ValueError('expected an uncompressed 32 x 32 icon of 16 colours')
    table = dib[start - 64:start]
    mask = start + SIZE * 16
    rgba = bytearray()
    for y in range(SIZE - 1, -1, -1):
        for x in range(SIZE):
            index = dib[start + y * 16 + x // 2] >> (0 if x % 2 else 4) & 15
            clear = dib[mask + y * 4 + x // 8] >> (7 - x % 8) & 1
            blue, green, red = table[4 * index:4 * index + 3]
            rgba += bytes((0, 0, 0, 0) if clear else (red, green, blue, 255))
    return bytes(rgba)


def enlarged(rgba: bytes, scale: int) -> bytes:
    rows = [rgba[y * SIZE * 4:(y + 1) * SIZE * 4] for y in range(SIZE)]
    return b''.join(b''.join(row[4 * x:4 * x + 4] * scale for x in range(SIZE)) * scale for row in rows)


def site_icons(tree: Path) -> dict[str, bytes]:
    """File name -> bytes of the four icon files."""
    rgba = icon_pixels((Path(tree) / SOURCE).read_bytes())
    small = png(SIZE, SIZE, rgba)
    # A .ico holding one PNG picture, as web/icons/favicon.ico does.
    favicon = struct.pack('<HHH', 0, 1, 1) + struct.pack('<BBBBHHII', SIZE, SIZE, 0, 0, 1, 32, len(small), 22) + small
    # icon-512.png: the picture of a link preview (web/oddballz/index.html og:image), as Petz 5's 512-pixel one.
    return {'icon-32.png': small, 'icon-192.png': png(SIZE * 6, SIZE * 6, enlarged(rgba, 6)),
            'icon-512.png': png(SIZE * 16, SIZE * 16, enlarged(rgba, 16)), 'favicon.ico': favicon}


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--tree', type=Path, default=ROOT / 'resources/oddballz')
    parser.add_argument('--out', type=Path, default=ROOT / 'web' / 'oddballz' / 'icons')
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    for name, data in site_icons(args.tree).items():
        (args.out / name).write_bytes(data)
    print('wrote', sorted(path.name for path in args.out.iterdir()))


if __name__ == '__main__':
    main()
