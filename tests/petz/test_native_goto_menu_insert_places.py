"""Where BuildGotoMenu (408db0) inserts the Go To scene rows, read from the bytes of Petz 5.exe; nothing is run.

The loop over menu 122's rows keeps the row's position in ebx: 0 at the first GetMenuItemInfoA and one more after each
row's SetMenuItemInfoA, both by position. At the first separator, while the home rows' place is still 0, it sets the
travel rows' place to ebx + 2 and the home rows' place to one less (408f36). Menu 122's first separator is row 1, after
the Adoption Center, so the home scenes go from row 2 and the travel scenes from row 3, each group after a separator of
the template. web/petz/native-goto-menu.js takes the same places, and tests/petz/native-goto-menu-order.test.mjs checks
the rows it builds. The findings are in docs/petz/world/scene-travel.md.
"""
import hashlib
import os
import struct
import unittest
from pathlib import Path

GAME = os.environ.get('PETZ_GAME_DIR')
SKIP = 'Set PETZ_GAME_DIR to the original Petz 5 folder.'
SHA256 = '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
BASE = 0x400000
# The two calls of the loop, by their slots in the import address table.
IMPORTS = {0x5a745c: b'GetMenuItemInfoA', 0x5a747c: b'SetMenuItemInfoA'}
# (address, bytes) of the loop's instructions that decide the places, in their order.
LOOP = [
    (0x408dce, '33db'),                                        # xor ebx, ebx: the first row is position 0
    (0x408dd3, '895c245c895c2460'),                            # the travel place [esp+5c] and the home place [esp+60] are 0
    (0x408e9e, '516a015352'),                                  # GetMenuItemInfoA(popup, ebx, TRUE, &item)
    (0x408ebf, 'ff155c745a00'),
    (0x408f0c, '8b442434f6c4087434'),                          # a row without MFT_SEPARATOR (0x800) goes on at 408f49
    (0x408f15, 'b803000000c744243cfc2a00008944243089442438'),  # the separator gets mask 3, id 0x2afc and state 3
    (0x408f2a, '8b44246085c00f85db000000'),                    # only while the home place is 0: the first separator
    (0x408f36, '8d43028944245c8d50ff89542460'),                # travel place = ebx + 2, home place = travel place - 1
    (0x409018, '506a01be2c0000005351'),                        # SetMenuItemInfoA(popup, ebx, TRUE, &item)
    (0x409026, 'ff157c745a00'),
    (0x409033, '43'),                                          # inc ebx: the next row
    (0x40903e, '5351'),                                        # GetMenuItemInfoA(popup, ebx, TRUE, &item) again
    (0x409058, 'ff155c745a0085c00f8567feffff'),                # while it finds a row, back to 408ecd
]
# The rows of menu 122's popup that are separators.
SEPARATORS = [1, 2, 3, 6, 8, 11]


def popup_rows(data):
    """(id, text) of each row of a MENU template whose first item is its one popup."""
    items, at = [], 4
    while at < len(data):
        flags = struct.unpack_from('<H', data, at)[0]
        at += 2
        ident = None
        if not flags & 0x10:
            ident = struct.unpack_from('<H', data, at)[0]
            at += 2
        end = at
        while end < len(data) and data[end:end + 2] != b'\0\0':
            end += 2
        items.append((ident, data[at:end].decode('utf-16-le')))
        at = end + 2
    return items[1:]


@unittest.skipUnless(GAME, SKIP)
class GotoMenuInsertPlaces(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import pefile
        cls.path = Path(GAME) / 'Petz 5.exe'
        cls.pe = pefile.PE(str(cls.path))

    def test_executable(self):
        self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(), SHA256)

    def test_imports(self):
        names = {imp.address: imp.name for entry in self.pe.DIRECTORY_ENTRY_IMPORT for imp in entry.imports}
        for slot, name in IMPORTS.items():
            self.assertEqual(names[slot], name, hex(slot))

    def test_places_come_from_the_first_separator(self):
        for address, code in LOOP:
            expected = bytes.fromhex(code)
            self.assertEqual(self.pe.get_data(address - BASE, len(expected)), expected, hex(address))

    def test_first_separator_of_menu_122(self):
        entry = next(x for t in self.pe.DIRECTORY_ENTRY_RESOURCE.entries if t.id == 4
                     for n in t.directory.entries if n.id == 122 for x in n.directory.entries)
        rows = popup_rows(self.pe.get_data(entry.data.struct.OffsetToData, entry.data.struct.Size))
        self.assertEqual(rows[0], (11000, 'Adoption Center'))
        self.assertEqual([i for i, row in enumerate(rows) if row == (0, '')], SEPARATORS)


if __name__ == '__main__':
    unittest.main()
