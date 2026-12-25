"""Package the original Oddballz symbol in the Petz desktop frames.

Run python -m tools.oddballz.make_desktop_icons from the repository root.
"""
import struct
from pathlib import Path

from tools.oddballz.make_site_icons import ROOT, SIZE, SOURCE, icon_pixels
from tools.petz.make_site_icons import P, exact, framed, ico, png, small, tiny


def desktop_icons(rgba: bytes) -> dict[str, bytes]:
    def pixel(x, y):
        start = 4 * (SIZE * y + x)
        return tuple(rgba[start:start + 3]) if rgba[start + 3] else None

    # Keep the original 32-pixel symbol untouched inside the shared 44-pixel frame for 48..512 sizes;
    # sample pixel centres to 28 pixels only for the 16- and 32-pixel framed tab entries.
    indices = [(2 * i + 1) * SIZE // (2 * P) for i in range(P)]
    symbol_small = [[pixel(x, y) for x in indices] for y in indices]
    symbol_full = [[pixel(x, y) for x in range(SIZE)] for y in range(SIZE)]
    art = framed(symbol_full)
    windows = [(16, png(tiny(symbol_small))), (32, png(exact(small(symbol_small), 32, 1)))]
    windows.extend((size, png(exact(art, size, size // 48))) for size in (48, 96, 192))
    large = png(exact(art, 512, 11))
    mac = struct.pack('>4sI4sI', b'icns', len(large) + 16, b'ic09', len(large) + 8) + large
    return {'oddballz.ico': ico(windows), 'oddballz.png': large, 'oddballz.icns': mac}


if __name__ == '__main__':
    original = ROOT / 'resources' / 'oddballz' / SOURCE
    for name, data in desktop_icons(icon_pixels(original.read_bytes())).items():
        (ROOT / 'desktop' / 'icons' / name).write_bytes(data)
