"""The font converter makes the glyphs of a Windows-1252 system whatever this Windows' ANSI code page is: fonts
selected with ANSI_CHARSET, the raster faces from the Western font files, byte n drawn as its Windows-1252 character."""
import base64, ctypes, os, struct, unittest
from ctypes import wintypes as w
from pathlib import Path

from server.petz.native_font_resources import CP1252, WESTERN_RASTER_FILES, native_font_resource_packet

FONT_FOLDER = Path(os.environ.get('WINDIR', r'C:\Windows')) / 'Fonts'
UNASSIGNED = (0x81, 0x8d, 0x8f, 0x90, 0x9d)


def raster_fonts(path):
    """Every bitmap font of a .fon file (NE resources of type RT_FONT, FNT version 2 or 3):
    {'face', 'charset', 'height', 'first', 'last', 'glyphs': {byte: (width, rows of booleans)}}."""
    data = path.read_bytes(); ne = struct.unpack_from('<I', data, 0x3c)[0]
    table = ne + struct.unpack_from('<H', data, ne + 0x24)[0]; shift = struct.unpack_from('<H', data, table)[0]; at = table + 2
    while True:
        kind, count = struct.unpack_from('<HH', data, at)
        if kind == 0: return
        at += 8
        for _ in range(count):
            offset, length = struct.unpack_from('<HH', data, at); at += 12
            if kind != 0x8008: continue
            fnt = data[offset << shift:(offset << shift) + (length << shift)]
            version, = struct.unpack_from('<H', fnt, 0); height, = struct.unpack_from('<H', fnt, 88); first, last = fnt[95], fnt[96]
            face_at, = struct.unpack_from('<I', fnt, 105); entry, start = (4, 118) if version == 0x200 else (6, 148); glyphs = {}
            for code in range(first, last + 1):
                width, = struct.unpack_from('<H', fnt, start + (code - first) * entry)
                bits, = struct.unpack_from('<H' if entry == 4 else '<I', fnt, start + (code - first) * entry + 2)
                glyphs[code] = (width, [[bool(fnt[bits + (x // 8) * height + y] & (0x80 >> (x % 8))) for x in range(width)] for y in range(height)])
            yield {'face': fnt[face_at:fnt.index(b'\0', face_at)].decode('ascii'), 'charset': fnt[85], 'height': height, 'first': first, 'last': last, 'glyphs': glyphs}


def drawn(font, code):
    """A packet glyph as (advance, rows of booleans) in the font's cell."""
    glyph = font['glyphs'][code]; mask = base64.b64decode(glyph['mask']); rows = [[False] * glyph['advance'] for _ in range(font['height'])]
    for y in range(glyph['height']):
        for x in range(glyph['width']):
            if any(mask[(y * glyph['width'] + x) * 3:(y * glyph['width'] + x) * 3 + 3]): rows[glyph['y'] + y][glyph['x'] + x] = True
    return glyph['advance'], rows


@unittest.skipUnless(os.name == 'nt', 'Windows GDI required')
class NativeFontCodePage(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.packet = native_font_resource_packet((1, 3), (0, 1), system=True, default_gui=True)
        cls.fonts = {(f['requestedFace'], f['style']): f for f in cls.packet['fonts']}

    def test_the_packet_records_windows_1252_and_the_faces_of_an_english_system(self):
        self.assertEqual(self.packet['codePage'], 1252)
        self.assertEqual(self.packet['complexBytes'], [0xad])  # the soft hyphen is the only format character
        self.assertEqual([c for c in range(256) if CP1252[c] != (bytes([c]).decode('cp1252') if c not in UNASSIGNED else chr(c))], [])
        self.assertEqual({key: font['selectedFace'] for key, font in self.fonts.items()},
                         {('MS Sans Serif', 0): 'MS Sans Serif', ('MS Sans Serif', 1): 'MS Sans Serif', ('Times New Roman', 0): 'Times New Roman',
                          ('Times New Roman', 1): 'Times New Roman', ('System', 0): 'System', ('DEFAULT_GUI_FONT', 0): 'MS Shell Dlg'})
        for font in self.packet['fonts']: self.assertEqual(len(font['glyphs']), 256)

    def test_accented_letters_are_glyphs_of_their_own_in_every_font(self):
        for key, font in self.fonts.items():
            with self.subTest(font=key):
                glyphs = font['glyphs']
                for accented, plain in ((0xe9, 0x65), (0xfc, 0x75), (0xf1, 0x6e), (0xc5, 0x41), (0xd6, 0x4f)):  # e acute, u diaeresis, n tilde, A ring, O diaeresis
                    self.assertEqual(glyphs[accented]['advance'], glyphs[plain]['advance'])
                    self.assertGreater(glyphs[accented]['height'], glyphs[plain]['height'])
                self.assertNotEqual(glyphs[0xdf]['mask'], glyphs[0x42]['mask'])  # sharp s is not B
                self.assertEqual(len({glyphs[c]['mask'] for c in range(0xc0, 0x100)}), 64)

    def test_the_raster_glyphs_are_those_of_the_western_font_files(self):
        for key, name in ((('MS Sans Serif', 0), 'MS Sans Serif'), (('System', 0), 'System')):
            path = FONT_FOLDER / WESTERN_RASTER_FILES[name]
            if not path.is_file(): self.skipTest(f'{path} is not installed')
            font = self.fonts[key]; source = [f for f in raster_fonts(path) if f['height'] == font['height']]
            self.assertEqual([(f['face'], f['charset']) for f in source], [(name, 0)])
            # GDI gives a control character its own advance and draws no glyph for a byte Windows-1252 leaves unassigned.
            different = [hex(c) for c in range(0x20, 0x100) if c != 0x7f and c not in UNASSIGNED and drawn(font, c) != source[0]['glyphs'][c]]
            self.assertEqual(different, [], name)

    def test_the_private_face_names_are_gone_after_the_conversion(self):
        g = ctypes.WinDLL('gdi32')
        g.CreateFontA.argtypes = [ctypes.c_int] * 5 + [w.DWORD] * 8 + [ctypes.c_char_p]; g.CreateFontA.restype = w.HFONT
        g.CreateCompatibleDC.argtypes = [w.HDC]; g.CreateCompatibleDC.restype = w.HDC
        g.SelectObject.argtypes = [w.HDC, w.HGDIOBJ]; g.SelectObject.restype = w.HGDIOBJ
        g.GetTextFaceA.argtypes = [w.HDC, ctypes.c_int, ctypes.c_char_p]; g.DeleteObject.argtypes = [w.HGDIOBJ]; g.DeleteDC.argtypes = [w.HDC]
        dc = g.CreateCompatibleDC(None)
        try:
            for face in WESTERN_RASTER_FILES:
                private = ('Pz' + face[2:]).encode('ascii'); font = g.CreateFontA(13, 0, 0, 0, 400, 0, 0, 0, 0, 0, 0, 0, 0, private)
                old = g.SelectObject(dc, font); name = ctypes.create_string_buffer(64); g.GetTextFaceA(dc, 64, name)
                g.SelectObject(dc, old); g.DeleteObject(font)
                self.assertNotEqual(name.value, private)
        finally:
            g.DeleteDC(dc)


if __name__ == '__main__':
    unittest.main()
