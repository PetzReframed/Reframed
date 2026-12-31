"""Draws the Petz Reframed icon: the red and blue paw print of the original Petz 5 icon (without its number,
the pad drawn whole) centred in a thin yellow frame, in the 16-colour VGA palette, with nothing behind the paw.

Usage: python tools/petz/make_site_icons.py web/icons
Writes: favicon.ico (16, 32 and 48 pixel pictures), favicon-{16,32}.png, icon-{48,96,192,512}.png (all transparent)
and logo-512-{teal,dark,navy}.png (opaque, with room for a round crop, for Discord and social pages)."""
import struct, sys, zlib
from pathlib import Path

PAW = """
.........BBBB...............
........BCCCCB..............
.......BCDDHDCB....BBBB.....
.......BCDHDDDCB..BCCCCB....
.......BCDDDHDCB.BCDHDCB....
........BCDDDDCB.BCDDHCB....
.BBBBB..BCCDDDCB.BCDDDCB....
BFFFFFB..BCCCCCB.BCCDDCB....
BFGGHGFB..BBBBB..BCCCCB.....
BFGHGGGFB.........BBBB......
BFFGGGGFB...BBBBB...........
BFFGGGGFB..BCCCCCBBBBBBB....
.BFFFFFFB.BFCCDDDCCCCCCCBB..
..BBFFFB..BFCDDHDDDDDDDDCCB.
....BBB...BFFDHDHDDDDDHDDDCB
..........BFFDDHDDDDDHDHDDCB
...BBBBB..BFFDHDDDDDDDHDDCCB
..BFGGFFB..BFGDDDDDDDDDDDCCB
.BFGHGHGFB.BFGGGGGGGGDDCCBB.
.BFGGHGGFB.BFGGGGGGGGGCBB...
.BFFGGGFFB.BFGGGHGGGGFB.....
..BFFFFFB..BFGGHGGGGGFB.....
...BBBBB...BFGGGHGGGFB......
...........BFFGGGGGGFB......
............BFGGGGGFB.......
............BFFGGFFFB.......
.............BFFFFBB........
..............BBBB..........
""".strip().splitlines()
COLOURS = {'B': (0, 0, 0), 'C': (0, 0, 128), 'D': (0, 0, 255), 'F': (128, 0, 0), 'G': (255, 0, 0), 'H': (128, 128, 0)}
BLACK, YELLOW, OLIVE, WHITE = (0, 0, 0), (255, 255, 0), (128, 128, 0), (255, 255, 255)
BACKGROUNDS = {'teal': (0, 128, 128), 'dark': (43, 45, 49), 'navy': (20, 24, 60)}
P = 28  # the paw is 28 x 28
FRAME = 44  # shared with Oddballz and Babyz (32-pixel symbols + 1 clear pixel + 5-pixel frame on each side)
assert len(PAW) == P and all(len(row) == P for row in PAW)


PAW_PIXELS = [[COLOURS.get(c) for c in row] for row in PAW]


def symbol_at(art, offset, symbol):
    for y, row in enumerate(symbol):
        for x, c in enumerate(row):
            if c is not None: art[offset + y][offset + x] = c
    return art


def depth(x, y, g, radius):
    """How far the centre of pixel (x, y) lies inside a g x g square with rounded corners (negative outside)."""
    h = g / 2; qx, qy = abs(x + 0.5 - h) - (h - radius), abs(y + 0.5 - h) - (h - radius)
    return radius - (max(qx, 0) ** 2 + max(qy, 0) ** 2) ** 0.5 - min(max(qx, qy), 0)


def lit(x, y, g):
    """True on the upper and left sides of the frame, which catch the light."""
    nx, ny = x + 0.5 - g / 2, y + 0.5 - g / 2
    return nx < 0 if abs(nx) > abs(ny) else ny < 0


def frame(g):
    """g x g: a raised yellow frame with rounded corners (black edge, three yellow with a white glint on the lit
    sides and an olive shade on the others, black edge), clear inside. None is transparent. The Oddballz and Babyz
    page icons put their game's icon in it (tools/oddballz/make_site_icons.py)."""
    art = [[None] * g for _ in range(g)]
    for y in range(g):
        for x in range(g):
            d = depth(x, y, g, 7)
            if 0 <= d < 1 or 4 <= d < 5: art[y][x] = BLACK
            elif 1 <= d < 4: art[y][x] = WHITE if d < 2 and lit(x, y, g) else OLIVE if d >= 3 and not lit(x, y, g) else YELLOW
    return art


def framed(symbol=PAW_PIXELS):
    """44 x 44: the frame shared across all three games, with the symbol centred inside."""
    size = len(symbol)
    offset = (FRAME - size) // 2
    assert size <= FRAME - 12 and (FRAME - size) % 2 == 0
    return symbol_at(frame(FRAME), offset, symbol)


def small(symbol=PAW_PIXELS):
    """32 x 32, for a browser tab: a one-pixel yellow frame with rounded corners, then the symbol at its own size."""
    art = [[YELLOW if 0 <= depth(x, y, 32, 5) < 1.2 else None for x in range(32)] for y in range(32)]
    return symbol_at(art, 2, symbol)


ART = framed(); G = len(ART)


def png(pixels):
    """pixels: rows of (r, g, b, a)."""
    raw = b''.join(b'\0' + bytes(v for p in row for v in p) for row in pixels)
    chunk = lambda tag, data: struct.pack('>I', len(data)) + tag + data + struct.pack('>I', zlib.crc32(tag + data))
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', len(pixels[0]), len(pixels), 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')


def exact(art, size, scale, background=None):
    """The art at a whole-number scale, centred on a square of the given size."""
    g = len(art); off = (size - g * scale) // 2; assert off >= 0
    fill = (*background, 255) if background else (0, 0, 0, 0)
    out = []
    for y in range(size):
        row = []
        for x in range(size):
            ax, ay = (x - off) // scale, (y - off) // scale
            c = art[ay][ax] if 0 <= ax < g and 0 <= ay < g else None
            row.append((*c, 255) if c else fill)
        out.append(row)
    return out


def tiny(symbol=PAW_PIXELS):
    """16 x 16: the symbol at half size inside a one-pixel yellow frame with cut corners (the full frame turns to mud this small)."""
    out = [[(*YELLOW, 255) if depth(x, y, 16, 3) >= 0 else (0, 0, 0, 0) for x in range(16)] for y in range(16)]
    for ty in range(14):
        for tx in range(14):
            cells = [c for dy in (0, 1) for dx in (0, 1) if (c := symbol[ty * 2 + dy][tx * 2 + dx]) is not None]
            if cells: out[ty + 1][tx + 1] = (*(round(sum(c[i] for c in cells) / len(cells)) for i in range(3)), round(255 * len(cells) / 4))
            elif depth(tx + 1, ty + 1, 16, 3) >= 1.2: out[ty + 1][tx + 1] = (0, 0, 0, 0)
    return out


def ico(images):
    """A .ico holding PNG pictures (size, png bytes)."""
    head = struct.pack('<HHH', 0, 1, len(images)); offset = 6 + 16 * len(images); entries = b''; body = b''
    for size, data in images:
        entries += struct.pack('<BBBBHHII', size % 256, size % 256, 0, 0, 1, 32, len(data), offset + len(body)); body += data
    return head + entries + body


def main():
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    for name, colour in BACKGROUNDS.items(): (out / f'logo-512-{name}.png').write_bytes(png(exact(ART, 512, 8, colour)))
    png48 = png(exact(ART, 48, 1)); (out / 'icon-48.png').write_bytes(png48)
    (out / 'icon-96.png').write_bytes(png(exact(ART, 96, 2)))
    (out / 'icon-192.png').write_bytes(png(exact(ART, 192, 4)))
    (out / 'icon-512.png').write_bytes(png(exact(ART, 512, 11)))
    png16, png32 = png(tiny()), png(exact(small(), 32, 1))
    (out / 'favicon-16.png').write_bytes(png16); (out / 'favicon-32.png').write_bytes(png32)
    (out / 'favicon.ico').write_bytes(ico([(16, png16), (32, png32), (48, png48)]))
    print('wrote', sorted(p.name for p in out.iterdir() if p.suffix in ('.png', '.ico')))


if __name__ == '__main__':
    main()
