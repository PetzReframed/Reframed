"""Original Red Boomerang.toy and Hermit Crab.toy bytes, and the EXE Sprite_Crab, behind
web/petz/native-toy-boomerang.js, web/petz/native-sprite-crab.js and their table rows.

Pins each module's identity, the ported bodies, the root tables' own and inherited slots (the
boomerang's table ends at +2e8, without Sprite_Toss's SetFlyingLoop +2ec), GetSprite sizes and
tables, the constants and group names, the boomerang's foley jump table and the Sprite_Crab
constructor, SetUsed, resources and Host RunUpdate."""
import hashlib, os, struct, unittest
import pefile
from server.petz.import_assets import load_project_assets
from server.petz.native_toy_inventory import INVENTORY

GAME = os.environ.get('PETZ_GAME_DIR', '')
BASE = 0x10000000
BODIES = {
    'Toyz/Red Boomerang.toy': {
        0x1110: (0xfd, '43974460dcba08d79a55aac43ac70fb23b5141eeff9019687875bad469e753e6'),  # constructor
        0x12e0: (0x10e, '5e13b2fadeb0daca3a7e283ff7f82e9b606c3faae680dfe8e504ddbdb0765433'),  # InitToy +2e4
        0x13f0: (0x36f, 'fad5dc2940f0409b7c81234d8ea86249b46f8c2d47ca4486f78c1103370aaca5'),  # Host RunUpdate
        0x1760: (0x2a, 'f15824fcabab580c4be24408ddc65c7a4096c8d5cb6868219c5a05d86caed505'),  # RunClicksGrabbed +198
        0x1790: (0x1c3, '8a6d256fd96577ec210eacb2ec9d6de0acfb191130e3bbd0469e1d0cf3eda2ae'),  # RunClicksDropped +19c
        0x1960: (0xc8, '0bbdbbecb86b869f8bb8b5f6f99b811b4686d5e237320ced9a6742f1eb64c2f0'),  # SetUsed +274
        0x1a30: (0x17c, 'd43b04da0dd5a35b93e61bef4112b8cc369807d6791f0b5ad0d2ff736cc51fd5'),  # PlayFoleySound +2a8
        0x1c00: (0x9e, '79f8b423b74bcc5143879e662b9ba58de29b9d1b77b344d652db7caa5e94ccce'),  # GetSprite
    },
    'Toyz/Hermit Crab.toy': {
        0x1110: (0xc7, '788672eb13cf5d945803cdbfb2522d995735ee3d3514fad51c8d0b1b0540a2a0'),  # InitToy +2e4
        0x11e0: (0x13, '49bc67447d45fee6ff859b3ae20cc6b00aeadbbb99ba715ee0b9fb4c9ffb099a'),  # PlayFoleySound: jmp 4a8ce0
        0x1230: (0x105, '6b5f5a0b0834e6ba33d91de6abe00bffd7424be45c8b6e598632e524618bf854'),  # GetSprite
        0x1350: (0x3, 'e18aacce29affcdddaa5f641ac1ec12552e0fe9d066e6408941b1792818b8619'),  # +264: mov al,1; ret
    },
}
EXE_BODIES = {
    0x4974b0: (0xfa, 'cf6fddda7cd56d3531d3a5a195b5ef8346be9146906bb237f271720e6eb3c2da'),  # Sprite_Crab constructor
    0x4975b0: (0xb3, '29c859b611ff1679bc1d3dda9b9c79ea8c8a8c0dfe04603bfc7ad5bb3699f242'),  # SetUsed +274
    0x497730: (0x152, '5fe08c98161ed2b18d168f6c45d01dd615f4caa13a6c3cbd98c532b7f890df68'),  # resources +2e0
    0x497890: (0x864, '5a43547ee8d220b90623e39c86b782dc268cecc15edf5ee1daa0066b726205b2'),  # Host RunUpdate
}
TOYSPRITE_ROOT, TOYSPRITE_HOST = 0x5ab954, 0x5ab920


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class RedBoomerangHermitCrabEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        assets = load_project_assets()
        cls.resources = {name: len(assets.pe(assets.resource_root / name).resources) for name in BODIES}
        cls.raw = {name: assets.pe(assets.resource_root / name).data for name in BODIES}
        cls.pe = {name: pefile.PE(data=raw) for name, raw in cls.raw.items()}
        cls.exe = pefile.PE(os.path.join(GAME, 'Petz 5.exe'))
        exports = {e.ordinal: e.address + 0x400000 for e in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.imports = {name: {i.address: exports.get(i.ordinal) for m in pe.DIRECTORY_ENTRY_IMPORT for i in m.imports if i.ordinal}
                       for name, pe in cls.pe.items()}

    def word(self, name, va):
        return struct.unpack('<I', self.pe[name].get_data(va - BASE, 4))[0]

    def exe_word(self, va):
        return struct.unpack('<I', self.exe.get_data(va - 0x400000, 4))[0]

    def double(self, name, va):
        return struct.unpack('<d', self.pe[name].get_data(va - BASE, 8))[0]

    def text(self, name, va):
        return self.pe[name].get_data(va - BASE, 32).split(b'\0')[0].decode('latin-1')

    def slot(self, name, table, offset):
        target = self.word(name, BASE + table + offset)
        code = self.pe[name].get_data(target - BASE, 6)
        return self.imports[name][struct.unpack('<I', code[2:])[0]] if code[:2] == b'\xff\x25' else target

    def test_module_identity_and_bodies(self):
        rows = {row['container']: row for row in INVENTORY}
        for name, bodies in BODIES.items():
            self.assertEqual(hashlib.sha256(self.raw[name]).hexdigest(), rows[name]['sha256'])
            self.assertEqual(len(rows[name]['resources']), self.resources[name])
            for rva, (size, digest) in bodies.items():
                self.assertEqual(hashlib.sha256(self.pe[name].get_data(rva, size)).hexdigest(), digest, (name, hex(rva)))
        for va, (size, digest) in EXE_BODIES.items():
            self.assertEqual(hashlib.sha256(self.exe.get_data(va - 0x400000, size)).hexdigest(), digest, hex(va))

    def test_boomerang_tables_end_at_2e8_with_its_own_bodies(self):
        name = 'Toyz/Red Boomerang.toy'
        own = {0x0: 0x10001210, 0x198: 0x10001760, 0x19c: 0x10001790, 0x274: 0x10001960, 0x2a8: 0x10001a30, 0x2e4: 0x100012e0}
        for offset in range(0, 0x2ec, 4):
            expected = own.get(offset, self.exe_word(TOYSPRITE_ROOT + offset))
            self.assertEqual(self.slot(name, 0x34c0, offset), expected, hex(offset))
        self.assertEqual(self.word(name, BASE + 0x34c0 + 0x2ec), 0xfffffffc)  # the next table's RTTI offset, not +2ec
        self.assertEqual(self.slot(name, 0x348c, 8), 0x100013f0)  # Host RunUpdate
        # GetSprite: 0x3cd4 bytes and the constructor; the XDownload table 37e4; filmstrip names.
        code = self.pe[name].get_data(0x1c1e, 0x20)
        self.assertEqual(code[:5], b'\x68\xd4\x3c\x00\x00')
        self.assertEqual(self.word(name, 0x10001c5e), 0x100037e4)
        self.assertEqual([self.text(name, self.word(name, 0x10004030 + 4 * i)) for i in range(5)], ['Sprite_Toss_B1'] + ['XDownload'] * 4)
        # Constructor tables and vbtables.
        body = self.pe[name].get_data(0x1110, 0xfd)
        for value in (0x100037b4, 0x100037ac, 0x100034c0, 0x1000348c, 0x1000347c, 0x1000346c):
            self.assertIn(struct.pack('<I', value), body)
        self.assertEqual([struct.unpack('<i', self.pe[name].get_data(rva, 4))[0] for rva in (0x37ac, 0x37b0, 0x37b4, 0x37b8)], [-4, 0x894, -0x130, 0x3b98])

    def test_boomerang_constants_and_foley_table(self):
        name = 'Toyz/Red Boomerang.toy'
        self.assertEqual([self.double(name, va) for va in (0x10003420, 0x10003430, 0x10003438, 0x10003440, 0x100037c0, 0x100037c8, 0x100037d0, 0x100037d8)],
                         [3.141592653589793, 6.283185307179586, 30.0, 20.0, 10.0, 0.01, -1.0, 1.0])
        self.assertEqual([self.text(name, va) for va in (0x10004198, 0x100041a0, 0x100041ac)], ['UsedB', 'RestingA', 'DroppedA'])
        self.assertEqual([self.word(name, 0x10001bac + 4 * i) for i in range(8)],
                         [0x10001a4b, 0x10001a80, 0x10001b94, 0x10001b94, 0x10001b94, 0x10001b5c, 0x10001aec, 0x10001b24])
        foley = self.pe[name].get_data(0x1a30, 0x17c)
        for add in (b'\x83\xc0\x02', b'\x83\xc0\x06', b'\x83\xc0\x08', b'\x83\xc0\x0c'):
            self.assertIn(add, foley)

    def test_crab_module_and_sprite_crab_class(self):
        name = 'Toyz/Hermit Crab.toy'
        own = {0x0: 0x10001380, 0x264: 0x10001350, 0x2a8: 0x100011e0, 0x2e4: 0x10001110}
        for offset in range(0, 0x2ec, 4):
            self.assertEqual(self.slot(name, 0x249c, offset), own.get(offset, self.exe_word(0x5ae078 + offset)), hex(offset))
        self.assertEqual(self.slot(name, 0x2468, 8), 0x497890)
        # Sprite_Crab's own slots over ToySprite: +274, +2e0 and the Host RunUpdate.
        diff = [o for o in range(4, 0x2ec, 4) if self.exe_word(0x5ae078 + o) != self.exe_word(TOYSPRITE_ROOT + o)]
        self.assertEqual(diff, [0x274, 0x2e0])
        self.assertEqual([self.exe_word(0x5ae078 + o) for o in diff], [0x4975b0, 0x497730])
        self.assertEqual(self.exe_word(0x5ae044 + 8), 0x497890)
        body = self.pe[name].get_data(0x1230, 0x105)
        self.assertIn(b'\x68\x8c\x3c\x00\x00', body)
        for value in (0x10002790, 0x10002788, 0x1000249c, 0x10002468, 0x10002458, 0x10002448):
            self.assertIn(struct.pack('<I', value), body)
        ctor = self.exe.get_data(0x4974b0 - 0x400000, 0xfa)
        for value in (0x5ae078, 0x5ae044, 0x5ae034, 0x5ae024, 0x7d0, 0x12c):
            self.assertIn(struct.pack('<I', value), ctor)
        # The resources body is 4eb900's first strip, sounds and banner without the _Away strip (640b18).
        resources = self.exe.get_data(0x497730 - 0x400000, 0x152)
        self.assertNotIn(struct.pack('<I', 0x640b18), resources)
        self.assertIn(struct.pack('<I', 0x640b18), self.exe.get_data(0x4eb900 - 0x400000, 0x1a0))

    def test_sprite_crab_constants_and_groups(self):
        d = lambda va: struct.unpack('<d', self.exe.get_data(va - 0x400000, 8))[0]
        self.assertEqual([d(va) for va in (0x5ae390, 0x5ae388, 0x5a9578, 0x5aa918, 0x5a9570, 0x5ae380, 0x5ae378, 0x5abc50, 0x5ae008, 0x5ae018)],
                         [0.2, 4.0, 0.0, 0.1, 0.5, 6.0, 1.5, 3.0, 3.141592653589793, 6.283185307179586])
        self.assertEqual(struct.unpack('<f', self.exe.get_data(0x5a9590 - 0x400000, 4))[0], 0.0)
        names = [self.exe.get_data(va - 0x400000, 8).split(b'\0')[0] for va in (0x645b7c, 0x645b84, 0x645b8c, 0x645b94, 0x645b9c)]
        self.assertEqual(names, [b'HideA', b'CrabA', b'WalkC', b'WalkB', b'WalkA'])
        run = self.exe.get_data(0x497890 - 0x400000, 0x864)
        for value in (0x645b7c, 0x645b84, 0x645b8c, 0x645b94, 0x645b9c, 0x66a820, 0x669990, 0x6699a0, 0x5a79b8):
            self.assertIn(struct.pack('<I', value), run)
        # Static initializers: 669990 = 5ae008 (pi), 6699a0 = 5ae018 (2 pi).
        self.assertEqual(self.exe.get_data(0x4973d0 - 0x400000, 0x17), bytes.fromhex('a108e05a008b0d0ce05a00a390996600890d94996600c3'))
        self.assertEqual(self.exe.get_data(0x497410 - 0x400000, 0x17), bytes.fromhex('a118e05a008b0d1ce05a00a3a0996600890da4996600c3'))


if __name__ == '__main__':
    unittest.main()
