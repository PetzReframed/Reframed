"""The Oddballz page icons (web/oddballz/icons), made from the game's icon by tools/oddballz/make_site_icons.py.

The committed files are checked as they are (no assets needed). With the named asset tree present they are also made
again from resources/oddballz/loader/icons/1.ico and compared pixel for pixel; without it that test is skipped.
"""
from pathlib import Path
import struct
import unittest
import zlib

from tools.oddballz.make_site_icons import SOURCE, enlarged, icon_pixels, site_icons

ROOT = Path(__file__).resolve().parents[2]
ICONS = ROOT / 'web' / 'oddballz' / 'icons'
TREE = ROOT / 'resources/oddballz'


def png_pixels(data):
    """(width, height, RGBA bytes) of an 8-bit RGBA PNG whose rows are stored unfiltered, as the tool writes them."""
    assert data[:8] == b'\x89PNG\r\n\x1a\n'
    chunks, offset = [], 8
    while offset < len(data):
        size, tag = struct.unpack_from('>I4s', data, offset)
        body = data[offset + 8:offset + 8 + size]
        assert zlib.crc32(tag + body) == struct.unpack_from('>I', data, offset + 8 + size)[0]
        chunks.append((tag, body)); offset += 12 + size
    assert [tag for tag, _ in chunks] == [b'IHDR', b'IDAT', b'IEND']
    width, height, depth, colour, compression, filtering, interlace = struct.unpack('>IIBBBBB', chunks[0][1])
    assert (depth, colour, compression, filtering, interlace) == (8, 6, 0, 0, 0)
    rows = zlib.decompress(chunks[1][1]); stride = 1 + 4 * width
    assert len(rows) == stride * height and not any(rows[y * stride] for y in range(height))
    return width, height, b''.join(rows[y * stride + 1:(y + 1) * stride] for y in range(height))


def one_icon(pixels):
    """A 32 x 32, 16-colour .ico file whose colour indices are pixels(x, y) -> (index, clear), y counted from the top."""
    table = b''.join(bytes((16 * i, 8 * i, 4 * i, 0)) for i in range(16))  # blue, green, red, reserved
    colour, mask = bytearray(), bytearray()
    for y in range(31, -1, -1):  # bottom-up
        row = [pixels(x, y) for x in range(32)]
        colour += bytes(row[x][0] << 4 | row[x + 1][0] for x in range(0, 32, 2))
        mask += bytes(sum(row[x + bit][1] << (7 - bit) for bit in range(8)) for x in range(0, 32, 8))
    dib = struct.pack('<IiiHHIIiiII', 40, 32, 64, 1, 4, 0, len(colour) + len(mask), 0, 0, 0, 0) + table + colour + mask
    return struct.pack('<HHH', 0, 1, 1) + struct.pack('<BBBBHHII', 32, 32, 16, 0, 1, 4, len(dib), 22) + dib


class SiteIconTests(unittest.TestCase):
    def test_an_icon_decodes_to_its_colours_and_its_mask(self):
        rgba = icon_pixels(one_icon(lambda x, y: ((x + y) % 16, x == 31 - y)))
        for x, y in ((0, 0), (5, 0), (0, 5), (31, 31), (17, 30)):
            index = (x + y) % 16
            self.assertEqual(rgba[4 * (32 * y + x):4 * (32 * y + x) + 4], bytes((4 * index, 8 * index, 16 * index, 255)), (x, y))
        for y in range(32):
            self.assertEqual(rgba[4 * (32 * y + 31 - y):4 * (32 * y + 31 - y) + 4], bytes(4), y)
        self.assertEqual(enlarged(rgba, 1), rgba)
        big = enlarged(rgba, 3)
        self.assertEqual(len(big), 96 * 96 * 4)
        self.assertEqual(big[4 * (96 * 17 + 14):4 * (96 * 17 + 14) + 4], rgba[4 * (32 * 5 + 4):4 * (32 * 5 + 4) + 4])
        for damaged in (b'', one_icon(lambda x, y: (0, 0))[:-1], one_icon(lambda x, y: (0, 0)).replace(struct.pack('<iiHH', 32, 64, 1, 4), struct.pack('<iiHH', 32, 64, 1, 8))):
            with self.assertRaises(ValueError):
                icon_pixels(damaged)

    def test_the_committed_icons_are_one_picture_at_two_sizes(self):
        width, height, small = png_pixels((ICONS / 'icon-32.png').read_bytes())
        self.assertEqual((width, height), (32, 32))
        self.assertEqual(png_pixels((ICONS / 'icon-192.png').read_bytes()), (192, 192, enlarged(small, 6)))
        self.assertEqual(png_pixels((ICONS / 'icon-512.png').read_bytes()), (512, 512, enlarged(small, 16)))
        # Every pixel is one of the 16 colours, opaque, or clear; the picture has both.
        pixels = {small[i:i + 4] for i in range(0, len(small), 4)}
        self.assertTrue(bytes(4) in pixels and 2 < len(pixels) <= 17 and all(p[3] == 255 for p in pixels - {bytes(4)}))
        favicon = (ICONS / 'favicon.ico').read_bytes()
        self.assertEqual(struct.unpack_from('<HHH', favicon), (0, 1, 1))
        size, offset = struct.unpack_from('<II', favicon, 14)
        self.assertEqual((favicon[6:8], offset, favicon[offset:]), (b'\x20\x20', 22, (ICONS / 'icon-32.png').read_bytes()))
        self.assertEqual(size, len(favicon) - 22)
        self.assertEqual(sorted(path.name for path in ICONS.iterdir()), ['favicon.ico', 'icon-192.png', 'icon-32.png', 'icon-512.png'])

    def test_the_committed_icons_are_the_game_icon_of_the_asset_tree(self):
        if not (TREE / SOURCE).is_file():
            self.skipTest('the Oddballz asset tree (resources/oddballz/) is not in this checkout')
        made = site_icons(TREE)
        self.assertEqual(sorted(made), ['favicon.ico', 'icon-192.png', 'icon-32.png', 'icon-512.png'])
        for name in ('icon-32.png', 'icon-192.png', 'icon-512.png'):
            self.assertEqual(png_pixels(made[name]), png_pixels((ICONS / name).read_bytes()), name)
        self.assertEqual(png_pixels(made['icon-32.png'])[2], icon_pixels((TREE / SOURCE).read_bytes()))
        # The program's own two icons are the same picture as the loader's.
        for other in ('program/icons/1.ico', 'program/icons/100.ico'):
            self.assertEqual((TREE / other).read_bytes(), (TREE / SOURCE).read_bytes(), other)


if __name__ == '__main__':
    unittest.main()
