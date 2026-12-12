"""Writes the Oddballz page icons from the game's own icon, in the frame of the Petz Reframed site icon
(tools/petz/make_site_icons.py), so that the games' icons are one family.

The picture is the icon of ODDBALLZ.EXE in the named asset tree (resources/oddballz/loader/icons/1.ico: 32 x 32, 16
colours, with its transparency mask). Nothing of it is redrawn. The frame is Petz's, drawn 44 pixels wide where Petz's
is 40 around its 28-pixel paw: the same ring, one clear pixel, then the icon's 32 x 32 pixels in their own places.
icon-192.png holds it four times as large and icon-512.png eleven times, without smoothing. A 32-pixel picture has no
room for the frame around the icon at its own size, so icon-32.png and favicon.ico (the browser tab) hold the icon's
pixels without it, and favicon.ico holds the 32 pixel PNG.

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
from tools.petz.make_site_icons import exact, frame

SOURCE = 'loader/icons/1.ico'
SIZE = 32
FRAME = SIZE + 12  # the frame's ring and clear pixel on each side, as around Petz's paw


def dib_pixels(dib: bytes) -> bytes:
    """The RGBA pixels (top-down rows) of an uncompressed 32 x 32 icon image of 16 or 256 colours."""
    width, height, planes, bits = dib_size(dib)
    start = pixels_offset(dib)
    stride = SIZE * bits // 8
    # An icon's bitmap is twice its height: the colour rows, then the mask rows; both bottom-up, rows padded to 32 bits.
    if (width, height, planes) != (SIZE, 2 * SIZE, 1) or bits not in (4, 8) or struct.unpack_from('<I', dib, 16)[0] != 0 \
            or len(dib) != start + SIZE * stride + SIZE * 4:
        raise ValueError('expected an uncompressed 32 x 32 icon of 16 or 256 colours')
    table = dib[struct.unpack_from('<I', dib)[0]:start]
    mask = start + SIZE * stride
    rgba = bytearray()
    for y in range(SIZE - 1, -1, -1):
        for x in range(SIZE):
            index = dib[start + y * stride + x * bits // 8] >> (8 - bits - x * bits % 8) & (1 << bits) - 1
            clear = dib[mask + y * 4 + x // 8] >> (7 - x % 8) & 1
            blue, green, red = table[4 * index:4 * index + 3]
            rgba += bytes((0, 0, 0, 0) if clear else (red, green, blue, 255))
    return bytes(rgba)


def icon_pixels(ico: bytes) -> bytes:
    """The RGBA pixels (top-down rows) of the one image of an .ico file."""
    images = read_container(ico, 1)
    if len(images) != 1:
        raise ValueError('expected an icon file with one image')
    return dib_pixels(images[0][1])


def framed(rgba: bytes, size: int, scale: int) -> bytes:
    """RGBA bytes of a size x size picture: the frame (FRAME pixels wide) with the icon inside it, enlarged by a whole
    scale and centred; the icon's clear pixels show what the frame has there, nothing."""
    art = frame(FRAME)
    for y in range(SIZE):
        for x in range(SIZE):
            red, green, blue, alpha = rgba[4 * (y * SIZE + x):4 * (y * SIZE + x) + 4]
            if alpha:
                art[6 + y][6 + x] = (red, green, blue)
    return b''.join(bytes(value for pixel in row for value in pixel) for row in exact(art, size, scale))


def icon_files(rgba: bytes) -> dict[str, bytes]:
    """File name -> bytes of the four icon files of a game's 32 x 32 icon."""
    small = png(SIZE, SIZE, rgba)
    # A .ico holding one PNG picture, as web/icons/favicon.ico does.
    favicon = struct.pack('<HHH', 0, 1, 1) + struct.pack('<BBBBHHII', SIZE, SIZE, 0, 0, 1, 32, len(small), 22) + small
    # icon-512.png: the picture of a link preview (the page's og:image), as Petz 5's 512-pixel one.
    return {'icon-32.png': small, 'icon-192.png': png(192, 192, framed(rgba, 192, 4)),
            'icon-512.png': png(512, 512, framed(rgba, 512, 11)), 'favicon.ico': favicon}


def site_icons(tree: Path) -> dict[str, bytes]:
    """File name -> bytes of the four Oddballz icon files."""
    return icon_files(icon_pixels((Path(tree) / SOURCE).read_bytes()))


def write_icons(files: dict[str, bytes], out: Path) -> None:
    out.mkdir(parents=True, exist_ok=True)
    for name, data in files.items():
        (out / name).write_bytes(data)
    print('wrote', sorted(path.name for path in out.iterdir()))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument('--tree', type=Path, default=ROOT / 'resources/oddballz')
    parser.add_argument('--out', type=Path, default=ROOT / 'web' / 'oddballz' / 'icons')
    args = parser.parse_args()
    write_icons(site_icons(args.tree), args.out)


if __name__ == '__main__':
    main()
