"""The Babyz icons (web/babyz/icons), the picture of Babyz's card on the game chooser, made from the icon of Babyz.exe
by tools/babyz/make_site_icons.py: the icon in the frame of the Petz Reframed site icon at 192 and 512 pixels, the icon
alone at 32.

The committed files are checked as they are (no installation needed). With BABYZ_GAME_DIR naming a Babyz installation
they are also made again from its program and compared pixel for pixel; without it that test is skipped.
"""
import json
import os
from pathlib import Path
import struct
import unittest

from tests.oddballz.test_oddballz_site_icons import png_pixels
from tools.babyz.make_desktop_icons import desktop_icons
from tools.babyz.make_site_icons import EXECUTABLE, program_icon, site_icons
from tools.oddballz.make_site_icons import dib_pixels, framed
from tools.petz.assets.kinds._graphics import read_container

ROOT = Path(__file__).resolve().parents[2]
ICONS = ROOT / 'web' / 'babyz' / 'icons'


def one_image(pixels):
    """A 32 x 32, 256-colour icon image (a DIB with its mask) whose colour indices are pixels(x, y) -> (index, clear),
    y counted from the top."""
    table = b''.join(bytes((i, 255 - i, i // 2, 0)) for i in range(256))  # blue, green, red, reserved
    colour, mask = bytearray(), bytearray()
    for y in range(31, -1, -1):  # bottom-up
        row = [pixels(x, y) for x in range(32)]
        colour += bytes(index for index, _ in row)
        mask += bytes(sum(row[x + bit][1] << (7 - bit) for bit in range(8)) for x in range(0, 32, 8))
    return struct.pack('<IiiHHIIiiII', 40, 32, 64, 1, 8, 0, len(colour) + len(mask), 0, 0, 0, 0) + table + colour + mask


class BabyzSiteIconTests(unittest.TestCase):
    def test_an_icon_of_256_colours_decodes_to_its_colours_and_its_mask(self):
        rgba = dib_pixels(one_image(lambda x, y: (8 * x + y & 255, x == y)))
        for x, y in ((0, 1), (31, 0), (5, 30), (30, 31)):
            index = 8 * x + y & 255
            self.assertEqual(rgba[4 * (32 * y + x):4 * (32 * y + x) + 4], bytes((index // 2, 255 - index, index, 255)), (x, y))
        for i in range(32):
            self.assertEqual(rgba[4 * (33 * i):4 * (33 * i) + 4], bytes(4), i)
        with self.assertRaises(ValueError):
            dib_pixels(one_image(lambda x, y: (0, 0))[:-1])

    def test_the_committed_icons_are_one_picture_framed_and_alone(self):
        width, height, small = png_pixels((ICONS / 'icon-32.png').read_bytes())
        self.assertEqual((width, height), (32, 32))
        self.assertEqual(png_pixels((ICONS / 'icon-192.png').read_bytes()), (192, 192, framed(small, 192, 4)))
        self.assertEqual(png_pixels((ICONS / 'icon-512.png').read_bytes()), (512, 512, framed(small, 512, 11)))
        # Every pixel is opaque or clear; the picture has both.
        pixels = {small[i:i + 4] for i in range(0, len(small), 4)}
        self.assertTrue(bytes(4) in pixels and len(pixels) > 2 and all(p[3] == 255 for p in pixels - {bytes(4)}))
        favicon = (ICONS / 'favicon.ico').read_bytes()
        self.assertEqual(struct.unpack_from('<HHH', favicon), (0, 1, 1))
        self.assertEqual((favicon[6:8], struct.unpack_from('<I', favicon, 18)[0], favicon[22:]), (b'\x20\x20', 22, (ICONS / 'icon-32.png').read_bytes()))
        self.assertEqual(sorted(path.name for path in ICONS.iterdir()), ['favicon.ico', 'icon-192.png', 'icon-32.png', 'icon-512.png'])

    def test_desktop_packages_use_the_petz_frames_around_the_babyz_symbol(self):
        desktop = ROOT / 'desktop'
        config = json.loads((desktop / 'babyz.conf.json').read_text(encoding='utf8'))
        files = {(desktop / path).name: (desktop / path).read_bytes() for path in config['bundle']['icon']}
        symbol = png_pixels((ICONS / 'icon-32.png').read_bytes())[2]
        expected = desktop_icons(symbol)
        self.assertEqual(files.keys(), expected.keys())

        def check_frame(data, size, margin):
            width, height, pixels = png_pixels(data)
            self.assertEqual((width, height), (size, size))
            petz = ROOT / 'web/icons' / (('favicon-' if size <= 32 else 'icon-') + str(size) + '.png')
            paw = png_pixels(petz.read_bytes())[2]
            self.assertNotEqual(pixels, paw)
            for y in range(size):
                edge = size if y < margin or y >= size - margin else margin
                start, end = y * size * 4, (y + 1) * size * 4
                for area in (slice(start, start + edge * 4), slice(end - edge * 4, end)):
                    self.assertEqual(pixels[area], paw[area], (size, y))

        windows = read_container(files['babyz.ico'], 1)
        self.assertEqual([(entry[0], entry[1]) for entry, _ in windows], [(n, n) for n in (16, 32, 48, 96, 192)])
        for (entry, data), (_, reference) in zip(windows, read_container(expected['babyz.ico'], 1)):
            size = entry[0]
            check_frame(data, size, {16: 1, 32: 2}.get(size, 8 * (size // 48)))
            self.assertEqual(png_pixels(data), png_pixels(reference))
        large = files['babyz.png']
        check_frame(large, 512, 80)
        self.assertEqual(png_pixels(large), png_pixels(expected['babyz.png']))
        check_frame((ICONS / 'icon-192.png').read_bytes(), 192, 32)
        check_frame((ICONS / 'icon-512.png').read_bytes(), 512, 80)
        mac = files['babyz.icns']
        self.assertEqual(struct.unpack_from('>4sI4sI', mac), (b'icns', len(mac), b'ic09', len(mac) - 8))
        self.assertEqual(mac[16:], large)

    @unittest.skipUnless(os.environ.get('BABYZ_GAME_DIR'), 'Set BABYZ_GAME_DIR to compare with a Babyz installation')
    def test_the_committed_icons_are_the_icon_of_the_program(self):
        game = Path(os.environ['BABYZ_GAME_DIR'])
        made = site_icons(game)
        for name in ('icon-32.png', 'icon-192.png', 'icon-512.png'):
            self.assertEqual(png_pixels(made[name]), png_pixels((ICONS / name).read_bytes()), name)
        self.assertEqual(png_pixels(made['icon-32.png'])[2], dib_pixels(program_icon(game / EXECUTABLE)))


if __name__ == '__main__':
    unittest.main()
