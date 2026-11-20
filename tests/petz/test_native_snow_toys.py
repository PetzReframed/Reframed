"""Read-only original Snow toy factory, class and ownership evidence.

These pins establish source contracts; they do not claim implemented gameplay.
Cached Ghidra class labels are unreliable here, so actual table targets/imports
and disassembled factory bytes are authoritative.
"""
import hashlib
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile

GAME = Path(os.environ.get('PETZ_GAME_DIR', 'D:/Others/Petz 5'))
BASE = 0x10000000
HASHES = {
    'Coal Bag': '8b81d614413a8c98996be47b45c85e0af4dfc74ba4bcde3658eb4b42428c4199',
    'Sled': '25e0fa04e8bb2d7c8b6f1a2fb8ad2cbe9ce5567482da9241dea2e79983932335',
    'Carrot Seeds': '23a6cec553ed2a965a07e0877485223aea54a9afcc065d4211e1ff79c7223d21',
}
BODIES = {
    'Coal Bag': [(0x1110, 214, 'bd0696942141d5a36583e2b869d36872a2c784377b698d4e95338ed903b12b16'),
                 (0x1220, 651, '03e81a9ddcb3bd9927267ddf92380f2eef110757f770d216054ae49e8eb48245'),
                 (0x14b0, 192, '9198b5a121383e53e56d4a1f6321f27f6deafa0a14b6d3c1964693e9364cbdfc'),
                 (0x1820, 738, 'bca68047d1950ea124a38ff130272b085759138f63916d7e531d27492ae8fb8e'),
                 (0x1b10, 243, '1416f0e0f027bf94dd2b4fbffa9a740e14624b2ba0500dee1f6f06ec12af2b2f'),
                 (0x1ed0, 494, '15f09cd671752bcbe6c568c668d24d434cb1d37564f288105346f02bfa107e5b'),
                 (0x2260, 337, 'fc48b7857effd6c38faca892558159d066e1e608728f5004819b07630f0f1fc5')],
    'Sled': [(0x1110, 229, '1545c09844e706b1925830bc75ab28ec10b34a021981f4b9e5b292e0ce6ef2e3'),
             (0x1230, 148, 'bcd28b428f7624c72a99729db9eb1617d37121182998ab31d7a08b01526c25b9'),
             (0x1830, 419, 'ab871e349cff242038e5e029b5fe884d87ce242bba8342d9c9acc1599564fb8b'),
             (0x1b40, 456, '6f8c74b8773863d81ae9cdccdc532ce56abe3261f08482e505d7276a26735b35'),
             (0x1d60, 1904, 'ad17539155974ff75f3823ab8057e32b9b8bb6a29a7c1f13d2a0728b0aa44c3c'),
             (0x3170, 158, '0c0103bfa9c0574eb678af208a01bf0f40237ad82c2503046278d638e6970fef')],
    'Carrot Seeds': [(0x1110, 230, 'd486867ff0b8144bea462c66805c71c197f3de80e7ec3cc8217c194c3d552f40'),
                     (0x1230, 727, 'c6e3283fc2940d31e71bb558a2498c8a4250ec100329426836d22b73f019c28c'),
                     (0x1510, 266, '724f3db4f04f36aff08b8f56bd984bd9daa619787d572729d101b244044a4d7b'),
                     (0x16a0, 807, 'b49c759daeeba74d5730b020df282cff30d79d40eaa9d2a046b758e03b1f39d3'),
                     (0x1640, 87, '0145df7b077a0cdab2e65447041f0b7aa84ac849b4edbd67124a66d47a4b6c22'),
                     (0x19d0, 130, 'adef9aeee256e720b2b334c564783eb5216fe3eabf86f9785fd25a2437778d6c'),
                     (0x1a60, 1143, '663f8ff2832b5e2110e68863ced45275e4fca6e352457d77fe75e271b0dc6266'),
                     (0x20c0, 298, 'e879b670cf6dd790e1febdd83f7dbffa65ecdb2b0df6c655e8e60d7cc9098dd0')],
}


@unittest.skipUnless((GAME / 'Petz 5.exe').is_file(), 'original game required')
class NativeSnowToyEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.modules = {name: pefile.PE(str(GAME / 'Resource/Toyz' / (name + '.toy'))) for name in HASHES}
        exe = pefile.PE(str(GAME / 'Petz 5.exe'))
        cls.exports = {e.ordinal: e.address + 0x400000 for e in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.md = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def word(self, p, rva): return struct.unpack('<I', p.get_data(rva, 4))[0]

    def imported(self, p, target):
        body = p.get_data(target - BASE, 6)
        if body[:2] != b'\xff\x25': return None
        pointer = struct.unpack('<I', body[2:])[0]
        row = next(x for lib in p.DIRECTORY_ENTRY_IMPORT for x in lib.imports if x.address == pointer)
        return self.exports.get(row.ordinal)

    def asm(self, name, start, size):
        return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.modules[name].get_data(start, size), BASE + start)]

    def test_original_modules_and_complete_recovered_bodies(self):
        for name, digest in HASHES.items():
            with self.subTest(module=name):
                p = self.modules[name]
                self.assertEqual(hashlib.sha256(p.__data__).hexdigest(), digest)
                for rva, size, expected in BODIES[name]:
                    self.assertEqual(hashlib.sha256(p.get_data(rva, size)).hexdigest(), expected, hex(rva))

    def test_selector_factories_and_distinct_allocation_sizes(self):
        expected = {'Coal Bag': (0x23b4, [0x2287, 0x22b2, 0x2355, 0x2355, 0x2376]),
                    'Sled': (0x3210, [0x318e, 0x31b3, 0x31b3, 0x31b3, 0x31d4]),
                    'Carrot Seeds': (0x21ec, [0x20e7, 0x2169, 0x218e, 0x218e, 0x21af])}
        for name, (table, branches) in expected.items():
            self.assertEqual(struct.unpack('<5I', self.modules[name].get_data(table, 20)), tuple(BASE + x for x in branches))
        for name, rva, size in [('Coal Bag', 0x2287, 0x3c84), ('Coal Bag', 0x22b2, 0x3c7c),
                                ('Sled', 0x318e, 0x3cac), ('Carrot Seeds', 0x20e7, 0x3c84),
                                ('Carrot Seeds', 0x2169, 0x3ca4)]:
            self.assertEqual(self.asm(name, rva, 5), [f'push 0x{size:x}'])

    def test_exact_class_identity_and_module_override_slots(self):
        rows = [('Coal Bag', 0x4560, b'Sprite_Coal_X1', {0x198: 0x1800, 0x19c: 0x1820, 0x200: 0x17d0, 0x2e0: 0x14b0, 0x2e4: 0x1590}),
                ('Coal Bag', 0x48f0, b'Sprite_BagC_X1', {0x1a4: 0x1d20, 0x1a8: 0x1c10, 0x1ac: 0x1ed0, 0x2e8: 0x1cf0}),
                ('Sled', 0x5540, b'Sprite_Sled_X1', {0x198: 0x19e0, 0x1ec: 0x1b40, 0x2a8: 0x1b20, 0x2e4: 0x12d0}),
                ('Carrot Seeds', 0x35b8, b'Sprite_Seed_C1', {0x19c: 0x1a60, 0x200: 0x19d0, 0x2e0: 0x1510, 0x2e4: 0x16a0, 0x2fc: 0x1640}),
                ('Carrot Seeds', 0x3964, b'Sprite_SBox_C1', {0x2a8: 0x1fe0, 0x2e4: 0x1ee0, 0x2f0: 0x2200})]
        for name, root, class_name, overrides in rows:
            p = self.modules[name]
            locator = self.word(p, root - 4) - BASE
            descriptor = self.word(p, locator + 12) - BASE
            self.assertEqual(p.get_data(descriptor + 8, 64).split(b'\0')[0], b'.?AV' + class_name + b'@@')
            for slot, target in overrides.items(): self.assertEqual(self.word(p, root + slot), BASE + target)
            self.assertEqual(self.imported(p, self.word(p, root - 0x34 + 0xc)), 0x4c15d0)
            self.assertEqual(self.imported(p, self.word(p, root - 0x34 + 0x10)), 0x4c18d0)

    def test_carrot_extended_seed_layout_and_real_seed_constructor(self):
        code = self.asm('Carrot Seeds', 0x1110, 230)
        self.assertIn('lea eax, [esi + 0x3c98]', code)
        self.assertIn('call dword ptr [0x1000335c]', code)
        self.assertIn('mov dword ptr [esi + 0x3c90], 0xffffffff', code)
        self.assertIn('mov byte ptr [esi + 0x3c94], bl', code)
        p = self.modules['Carrot Seeds']
        ordinal = next(x.ordinal for lib in p.DIRECTORY_ENTRY_IMPORT for x in lib.imports if x.address == BASE + 0x335c)
        self.assertEqual(self.exports[ordinal], 0x4a1cd0)
        self.assertEqual(self.imported(p, self.word(p, 0x3584 + 4)), 0x4a1f90)
        for slot, target in [(0x148, 0x4205c0), (0x170, 0x420660), (0x174, 0x420670),
                             (0x178, 0x420680), (0x17c, 0x420690)]:
            self.assertEqual(self.imported(p, self.word(p, 0x35b8 + slot)), target)

    def test_coal_and_bag_host_rtti_is_embedded_sprite_not_area(self):
        p = self.modules['Coal Bag']
        for host, expected in [(0x48bc, b'.?AVSprite_BagC_X1@@'),
                               (0x452c, b'.?AVSprite_Coal_X1@@')]:
            locator = self.word(p, host - 4) - BASE
            self.assertEqual(self.word(p, locator + 4), 0x3430)
            hierarchy = self.word(p, locator + 16) - BASE
            array = self.word(p, hierarchy + 12) - BASE
            bases = []
            for i in range(self.word(p, hierarchy + 8)):
                descriptor = self.word(p, array + i * 4) - BASE
                name = self.word(p, descriptor) - BASE
                bases.append((p.get_data(name + 8, 80).split(b'\0')[0],
                              struct.unpack('<iii', p.get_data(descriptor + 8, 12))))
            self.assertEqual(bases[0], (expected, (0, -1, 0)))
            self.assertIn((b'.?AVHost@@', (0x3430, -1, 0)), bases)
            self.assertIn((b'.?AVAlpoSprite@@', (0, -1, 0)), bases)
            self.assertNotIn(b'.?AVArea@@', [name for name, _ in bases])
        self.assertEqual(self.imported(p, self.word(p, 0x4560 + 0x15c)), 0x420610)
        self.assertEqual(self.imported(p, self.word(p, 0x4560 + 0x6c)), 0x4a85e0)
        family = pefile.PE(str(GAME / 'Resource/Area/Family Room.env'))
        self.assertEqual(self.imported(family, self.word(family, 0x6a14 + 0x28)), 0x420c10)

    def test_sled_owns_auxiliary_film_and_custom_update(self):
        p = self.modules['Sled']
        self.assertEqual(self.word(p, 0x550c + 8), BASE + 0x1a00)
        code = self.asm('Sled', 0x1230, 148)
        self.assertIn('mov ecx, dword ptr [esi + 0x3c60]', code)
        self.assertIn('call dword ptr [eax]', code)
        self.assertIn('mov dword ptr [esi + 0x3c60], 0', code)
        self.assertLess(code.index('call dword ptr [eax]'), code.index('call dword ptr [0x10005360]'))

    def test_carrot_module_plant_and_decoration_names_are_exact(self):
        p = self.modules['Carrot Seeds']
        def strings(rva, count):
            return [p.get_data(pointer - BASE, 64).split(b'\0')[0].decode('ascii')
                    for pointer in struct.unpack('<' + 'I' * count, p.get_data(rva, count * 4))]
        planted = ['Planted' + variety + stage for variety in 'ABC' for stage in 'ABCDEF']
        planted[4:6] = ['PlantedDE', 'PlantedDF']
        self.assertEqual(strings(0x5144, 18), planted)
        self.assertEqual(strings(0x518c, 6), ['UsedB' + stage for stage in 'ABCDEF'])
        code = self.asm('Carrot Seeds', 0x16a0, 807)
        # The module intentionally selects entry four for stored orientation zero.
        self.assertIn('mov eax, dword ptr [0x1000519c]', code)
        self.assertIn('mov dword ptr [esi + 0x3c6c], 0', code)


if __name__ == '__main__':
    unittest.main()
