"""Original heterogeneous target getters reached by Snowball collision19c0."""
import os
from pathlib import Path
import struct
import unittest

import pefile

GAME = Path(os.environ.get('PETZ_GAME_DIR', r'D:\Others\Petz 5'))


class SnowballCollisionRoutingSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if not (GAME/'Petz 5.exe').is_file():
            raise unittest.SkipTest('Original Petz 5 files required')
        cls.exe = pefile.PE(str(GAME/'Petz 5.exe'))
        cls.exports = {s.ordinal: s for s in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}

    def target(self, module, root, slot):
        base = module.OPTIONAL_HEADER.ImageBase
        address = struct.unpack('<I', module.get_data(root+slot, 4))[0]
        if module is self.exe:
            return address
        raw = module.get_data(address-base, 6)
        if raw[:2] != b'\xff\x25':
            return address
        iat = struct.unpack('<I', raw[2:])[0]
        imported = next(s for library in module.DIRECTORY_ENTRY_IMPORT for s in library.imports if s.address == iat)
        symbol = self.exports[imported.ordinal]
        return self.exe.OPTIONAL_HEADER.ImageBase + symbol.address

    def test_snow_props_are_nontoys_nonpets_and_share_exact_geometry(self):
        snow = pefile.PE(str(GAME/'Resource/Area/Snow Scene.env'))
        for module, root in [(snow, 0x76f0), (snow, 0x7da8), (snow, 0x8f80),
                             (self.exe, 0x5bc5a8-0x400000)]:
            for slot, expected in [(0x10, 0x4b2670), (0x20, 0x4b2670), (0x28, 0x420c10)]:
                with self.subTest(root=hex(root), slot=hex(slot)):
                    self.assertEqual(self.target(module, root, slot), expected)
        self.assertEqual(self.exe.get_data(0x4b2670-0x400000, 3), bytes.fromhex('32c0c3'))
        self.assertEqual(self.exe.get_data(0x420c10-0x400000, 7), bytes.fromhex('8d8140010000c3'))
        self.assertEqual(self.target(self.exe, 0x5bc5a8-0x400000, 0x188), 0x584210)
        self.assertEqual(self.exe.get_data(0x584210-0x400000, 5), bytes.fromhex('66b8d100c3'))

    def test_reached_case_pet_and_toy_motion_getters_have_exact_inherited_bodies(self):
        rows = [(self.exe, root-0x400000) for root in [0x5ba5c8, 0x5b7e28, 0x5b88c0, 0x5b92d8]]
        for filename, roots in [('Coal Bag', [0x48f0, 0x4560]), ('Carrot Seeds', [0x3964, 0x35b8]),
                                ('Sled', [0x5540]), ('Snowballz', [0x4520])]:
            module = pefile.PE(str(GAME/'Resource/Toyz'/f'{filename}.toy'))
            rows.extend((module, root) for root in roots)
        for module, root in rows:
            for slot, expected in [(0x170, 0x420660), (0x27c, 0x420b50), (0x284, 0x420b70)]:
                with self.subTest(root=hex(root), slot=hex(slot)):
                    self.assertEqual(self.target(module, root, slot), expected)
        for address, code in [(0x420660, '8a8169360000c3'), (0x420b50, 'dd81d03b0000c3'),
                              (0x420b70, 'dd81d83b0000c3')]:
            self.assertEqual(self.exe.get_data(address-0x400000, 7), bytes.fromhex(code))

    def test_flowers_secondary_overrides_only_speed_with_constant_one(self):
        flowers = pefile.PE(str(GAME/'Resource/Toyz/Flowers.toy'))
        self.assertEqual(self.target(flowers, 0x5580, 0x27c), 0x100012b0)
        self.assertEqual(flowers.get_data(0x12b0, 7), bytes.fromhex('dd05a0580010c3'))
        self.assertEqual(struct.unpack('<d', flowers.get_data(0x58a0, 8))[0], 1)
        self.assertEqual(self.target(flowers, 0x5580, 0x284), 0x420b70)


if __name__ == '__main__':
    unittest.main()
