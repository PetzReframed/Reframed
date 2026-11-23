"""Original Beach.env Area_Beach bytes behind web/native-beach-*.js.

Pins the module identity and resource closure, the bodies the port implements, the root
table's own and inherited slots, the vbtables and class tables, the regions, the timers and
sound ids, the themed toy and shell tables, the wave's wash-up list and its AdjMatch, the
clouds' and plane's constants and the shells' own bodies. Note the Ghidra cache labels this
module's named methods 0x1000 above their code (Area_Beach::Area_Beach at 10003660 is
10002660 here)."""
import hashlib, os, struct, unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
from server.petz.import_assets import load_project_assets
from server.petz.native_beach_inventory import INVENTORY
from server.petz.native_beach_resources import native_beach_resource_packet

BASE = 0x10000000
GAME = os.environ.get('PETZ_GAME_DIR', '')
BODIES = {  # rva: (byte count, sha256)
    0x1110: (0x991, '9c33926a23fd04a54ba96048c4fb1cb3159fb5bf16f5fa1525585346447f0c65'),  # Ocean Wave Host RunUpdate
    0x1ab0: (0x94, 'd2ff8cb4b74c85a010b17b13d4497abadfa177c77ba9950c98c38920dd4c85de'),  # Ocean Wave Start (+2dc)
    0x1b50: (0xda, '0f186db1dc5220a2ea50f9d074d4ec2152372b252f484fc8d6ab0e6efc97ffb3'),  # cloud constructor
    0x1c30: (0x5, '0f0d08009759d20417f735a3838cc26c59c4dcc4b8edf12c9e0275abeb03b6e3'),  # cloud GetClassID: mov ax,0xd1
    0x1d90: (0xe9, '5eac4d37e38d5d5593b9d33d7fc7065cbb0d4f338b95ab7a2d53fe03b1b18dcf'),  # cloud Host RunUpdate
    0x1e80: (0x291, '12f9a57f4650c2b5d5e36d86464617e14113c40da5664c7ef107a5e93af35441'),  # cloud Start (+2dc)
    0x2260: (0xdb, 'a1e9264fa269080fbf0371cc0eccdd346674a17d431dc57e598c9f719f513fc5'),  # plane Init (+2d8)
    0x2340: (0x97, 'e79d144ef66295d48e3c1185e76abf1131221e8a076c974e1503f27a9c83b971'),  # plane Host RunUpdate
    0x23e0: (0x27e, 'e33e7bb9f40e8599bd43a4ca1f74336614e80c9f03a7322e8dac448f4fd04a2b'),  # plane Start (+2dc)
    0x2660: (0x120, 'ab69db5d4613431268ba2622eff08aed8a8981ae97b23a034d4cfcf7f7f6c1b6'),  # Area constructor
    0x2780: (0x3, '01cb47d078b4841b8408ec4fe278efa83115c6f6e101972987507d2b2b57dcf0'),  # +cc: xor al,al; ret
    0x27d0: (0x38, 'cfb3499608fa6739dfa8ffb978bcff815ac3b2f544aaf785fe2bb1773ca28a18'),  # Area destructor (unlinks +c6c)
    0x2810: (0x373, '79be2eae5e81199183db65b6616b9897c75f39e33419606665a2b24a0983822d'),  # RunUpdate
    0x2ba0: (0x10c, 'd520f8a2c471e809fa0c7457489fbaf79f212192f008c10c2061040bf976cd3f'),  # SetAdjRegion
    0x2cb0: (0x1b, 'efbc08d3424ea52026134dcf9dad54bd98b23afbd070880e10fe8567d69773f7'),  # GetWorldBoundary
    0x2cd0: (0x8c, '9b84ef3791ebcc79bd505be6d6f7e4060f7f1985ff3bc56ab784e27adcddf817'),  # RealGoToArea
    0x2d60: (0x38, '19c7360f703c56f5aa12e7ccf1da6d35b839faf5f3acd0f51c3cfd8a113c9cc0'),  # RealFillOnce
    0x2da0: (0x66d, '7b4a96070b64bd2bc32055c180ab346bbf868fb9376afa07017b92d861c12386'),  # InitTempAlpo
    0x35c0: (0x1ca, 'c7810ac7fac240c7c4f9d4fe91b88107c9879068bc19b486b0126cede193f0c5'),  # KillTempAlpo
}
LOCAL = {0x8: 0x2810, 0x1c: 0x2d60, 0x78: 0x2cd0, 0x8c: 0x2da0, 0x90: 0x35c0, 0xcc: 0x2780, 0xf0: 0x2cb0, 0xf4: 0x2ba0}
INHERITED = {0x0: 0x4c0b50, 0x30: 0x4b0060, 0x7c: 0x4b0d50, 0xb0: 0x4ad510, 0xbc: 0x4afd20, 0xe4: 0x4b2670, 0xe8: 0x4b2670,
             0x120: 0x4adb70, 0x130: 0x4b0dc0, 0x134: 0x4b0e20}


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class BeachAreaEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.assets = load_project_assets()
        cls.raw = cls.assets.pe(cls.assets.resource_root / 'Area/Beach.env').data
        cls.env = pefile.PE(data=cls.raw)
        cls.exe = pefile.PE(os.path.join(GAME, 'Petz 5.exe'))
        exports = {e.ordinal: e.address + 0x400000 for e in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.imports = {i.address: exports.get(i.ordinal) for m in cls.env.DIRECTORY_ENTRY_IMPORT for i in m.imports if i.ordinal}
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def word(self, rva):
        return struct.unpack('<I', self.env.get_data(rva, 4))[0]

    def double(self, rva):
        return struct.unpack('<d', self.env.get_data(rva, 8))[0]

    def resolve(self, table, slot):
        target = self.word(table + slot)
        code = self.env.get_data(target - BASE, 6)
        return self.imports[struct.unpack('<I', code[2:])[0]] if code[:2] == b'\xff\x25' else target

    def asm(self, rva, length=None):
        length = length or BODIES[rva][0]
        return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.env.get_data(rva, length), BASE + rva)]

    def text(self, va):
        return self.env.get_data(va - BASE, 64).split(b'\0')[0].decode('latin-1')

    def test_module_identity_and_resource_closure(self):
        self.assertEqual(hashlib.sha256(self.raw).hexdigest(), INVENTORY[0]['sha256'])
        packet = native_beach_resource_packet(self.assets)
        names = {(r['type'], r['name']) for r in packet['modules'][0]['resources']}
        self.assertEqual(len(names), 41)
        for row in [('SPR', 'BEACHWAVES'), ('SPR', 'BEACHCLOUDS'), ('SPR', 'BEACHPLANES'), ('BMP', 'BEACH'), ('BMP', 'BEACHN')]:
            self.assertIn(row, names)

    def test_bodies(self):
        for rva, (length, digest) in BODIES.items():
            self.assertEqual(hashlib.sha256(self.env.get_data(rva, length)).hexdigest(), digest, hex(rva))

    def test_root_table_and_constructor(self):
        for slot, rva in LOCAL.items():
            self.assertEqual(self.resolve(0x6d3c, slot), BASE + rva, hex(slot))
        for slot, target in INHERITED.items():
            self.assertEqual(self.resolve(0x6d3c, slot), target, hex(slot))
        text = self.env.sections[0]  # the table ends at +134: +138 is not code
        self.assertFalse(BASE + text.VirtualAddress <= self.word(0x6d3c + 0x138) < BASE + text.VirtualAddress + text.Misc_VirtualSize)
        self.assertEqual(struct.unpack('<2i', self.env.get_data(0x6e88, 8)), (-4, 0xca4))
        ctor = self.asm(0x2660)
        for line in ['mov dword ptr [esi + 4], 0x10006e88', 'lea eax, [esi + 0xca8]', 'lea eax, [esi + 0xc6c]', 'mov dword ptr [eax], 0x10006e78',
                     'mov dword ptr [esi], 0x10006d3c', 'mov dword ptr [esi + 0xae8], 0x10006d30', 'mov dword ptr [esi + 0xc18], 0x10006d20',
                     'mov dword ptr [ecx + esi + 4], 0x10006d10', 'mov byte ptr [esi + 0x694], 1', 'mov byte ptr [esi + 0x6a9], 1',
                     'mov byte ptr [esi + 0x9bd], 1', 'cmp edx, 0x19', 'mov byte ptr [esi + 0xc7c], dl']:
            self.assertIn(line, ctor)
        self.assertIn('push 0xcb4', self.asm(0x37c0, 0xa0))
        self.assertEqual(self.resolve(0x6e78, 0), BASE + 0x3c80)  # releasing XTSmartPtr: unlink, +c RET, clear
        self.assertEqual(self.asm(0x3c70, 1), ['ret '])

    def test_regions_go_to_and_fill(self):
        regions = self.asm(0x2ba0)
        for offset in ['0xd0', '0x138', '0x16c', '0x1a0']:
            self.assertIn('add ecx, ' + offset, regions)
        for value in ['0x64', '0x1c2', '0x384', '0x28a', '0x4b', '0x15e', '0x3b6', '0x23', '0x400', '0x29', '0xaf', '0x12c', '0x271', '0x1a9']:
            self.assertTrue(any(line.endswith(', ' + value) for line in regions), value)
        go = self.asm(0x2cd0)
        for line in ['mov ebx, 0xa', 'add edx, 5', 'mov dword ptr [esi + 0xc84], ecx', 'sete dl', 'mov ecx, 0xc8', 'mov ecx, 0x258']:
            self.assertIn(line, go)
        fill = self.asm(0x2d60)
        self.assertEqual(self.text(0x1000984c), 'Green Flying Disk')
        self.assertIn('call dword ptr [eax + 0x20]', fill)
        self.assertIn('add eax, 0xfffffc18', self.asm(0x2cb0))

    def test_run_update(self):
        update = self.asm(0x2810)
        for line in ['mov ecx, 0xc8', 'mov ecx, 0x7bc', 'cmp edx, 0x19', 'push 0x105', 'add edx, 0x106', 'add ebx, 0xf0', 'add edx, 0xf6',
                     'mov ecx, 0xe', 'cmp edx, 0x28', 'cmp edx, 0x5a', 'cmp edx, 5', 'cmp edx, 0xa', 'push 0x104', 'and ebx, 0xfffffff6', 'add ebx, 0x14']:
            self.assertIn(line, update)
        self.assertEqual([self.word(0x2b84 + 4 * i) - BASE for i in range(6)], [0x2a82, 0x2a82, 0x2a98, 0x2a82, 0x2a98, 0x2a6f])
        self.assertIn('add ecx, 0x78', self.asm(0x2a6f, 0x15))
        self.assertIn('add edx, 0xb4', self.asm(0x2a82, 0x10))
        self.assertIn('add eax, 0x104', self.asm(0x2a98, 0x10))

    def test_init_and_kill_temp(self):
        temp = self.asm(0x2da0)
        for line in ['push 0x3c74', 'call 0x10001b50', 'push 0x3c6c', 'push 0x3cdc', 'mov dword ptr [esi], 0x10006a18', 'mov dword ptr [esi], 0x10006ee8',
                     'mov dword ptr [ebp + 0xca0], esi', 'push 0x24', 'cmp edx, 0x1e', 'mov dword ptr [ebp + 0xca4], eax', 'push -0x32']:
            self.assertIn(line, temp)
        self.assertEqual(self.text(0x100098fc), 'Ocean Wave')
        self.assertEqual(self.text(0x100098b4), '\\Resource\\Toyz\\Hermit Crab.toy')
        self.assertEqual([self.text(self.word(0x9154 + 4 * i)) for i in range(4)], ['Green Shell', 'Purple Shell', 'Red Shell', 'White Shell'])
        self.assertEqual([self.text(self.word(0x9164 + 4 * i)) for i in range(3)],
                         ['\\Resource\\Toyz\\Beach Ball.toy', '\\Resource\\Toyz\\Fish Bone.toy', '\\Resource\\Toyz\\Stick.toy'])
        kill = self.asm(0x35c0)
        for line in ['lea esi, [edi + 0xc94]', 'mov ecx, dword ptr [edi + 0xc9c]', 'mov ecx, dword ptr [edi + 0xca0]', 'mov ecx, dword ptr [edi + 0xca4]',
                     'push 2', 'cmp eax, 0x1a', 'call dword ptr [edx + 0x6c]', 'mov eax, dword ptr [edi + 0xc78]']:
            self.assertIn(line, kill)
        self.assertEqual(self.imports[0x10006538], 0x4c0c90)  # Host::GetHostList

    def test_wave(self):
        wave = self.asm(0x1110)
        for line in ['call dword ptr [ebx + 0x790]', 'push 0xe', 'cmp edx, eax', 'mov ebx, 6', 'mov dword ptr [esp + 0x10], 0x10',
                     'mov dword ptr [esp + 0x10], 0x1c', 'push 4', 'push 0x5f', 'push 0x32', 'push 0x14', 'cmp eax, 0x64', 'mov ecx, 0xffffffe2',
                     'call dword ptr [edx + 0x298]', 'call dword ptr [edx + 0x274]', 'call dword ptr [edx + 0x6c]', 'cmp eax, 4']:
            self.assertIn(line, wave)
        names = {self.text(int(l.split()[-1], 16)) for l in wave if l.startswith('mov eax, 0x1000')}
        self.assertEqual(names, {'Driftwood', 'Fish Bone', 'Red Boomerang', 'Plate of Leftovers', 'Catz Plush', 'Dogz Plush', 'Red Shell', 'White Shell',
                                 'Hermit Crab', 'Purple Shell'})
        self.assertEqual(self.imports[0x10006080], 0x4e9c50)  # Sprite_Prop::RunUpdate
        start = self.asm(0x1ab0)
        for line in ['call dword ptr [0x1000608c]', 'call dword ptr [0x10006088]', 'mov dword ptr [esi + 0x3ca8], eax', 'mov byte ptr [esi + 0x13d], 1']:
            self.assertIn(line, start)
        self.assertEqual(self.imports[0x1000608c], 0x4e9d90)
        self.assertEqual(self.resolve(0x6ee8, 0x2dc), BASE + 0x1ab0)
        self.assertEqual(self.resolve(0x6eb4, 0x8), BASE + 0x1110)
        self.assertEqual(self.resolve(0x6ee8, 0x2d8), 0x4e9b20)  # Sprite_Prop::InitProp

    def test_clouds_and_plane(self):
        self.assertEqual(self.text(0x10009768), 'Clouds')
        self.assertEqual(self.text(0x100097d4), 'Planes')
        self.assertEqual([self.text(self.word(0x9144 + 4 * i)) for i in range(2)], ['Cloud1A', 'Cloud2A'])
        self.assertEqual([self.text(self.word(0x914c + 4 * i)) for i in range(2)], ['planeright', 'planeleft'])
        self.assertEqual([self.word(0x65d8), self.word(0x65dc)], [1000, 2000])
        self.assertEqual([self.double(0x65e0), self.double(0x65e8), self.double(0x65f0), self.double(0x65f8), self.double(0x69b8), self.double(0x69b0)],
                         [1.2, 0.8, 2.0, 1.6, 0.01, 0.0])
        self.assertEqual(self.double(0x65c0), 3.141592653589793)  # copied into 10009938 at load
        for rva, table in [(0x1e80, 6), (0x23e0, 6)]:
            self.assertIn(f'push {table}', self.asm(rva))
        self.assertEqual(self.resolve(0x668c, 0x2c8), 0x4ac660)  # AlpoSprite::SmoothPolarOffset
        self.assertIn('call dword ptr [edx + 0x1f8]', self.asm(0x1d90))
        self.assertNotIn('call dword ptr [edx + 0x1f8]', self.asm(0x2340))

    def test_shells(self):
        for name in ['Green', 'Purple', 'Red', 'White']:
            pe = pefile.PE(data=self.assets.pe(self.assets.resource_root / f'Toyz/{name} Shell.toy').data)
            init = [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(pe.get_data(0x1110, 0xb8), BASE + 0x1110)]
            for line in ['push 0x1a', 'push 2', 'push 0', 'push 6', 'push 0xf', 'push 7', 'add edx, 0xf', 'add edx, 0x1c', 'push 0xa']:
                self.assertIn(line, init, name)
            self.assertNotIn('push 0x1c', init)
            foley = [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(pe.get_data(0x11d0, 0x70), BASE + 0x11d0)]
            self.assertEqual('push 0x19' in foley, name == 'White', name)


if __name__ == '__main__':
    unittest.main()
