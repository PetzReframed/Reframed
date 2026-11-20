"""Original Snow Scene inventory evidence, before production room integration.

The cached COFF/Ghidra labels are unreliable here; these checks read actual PE
exports, vtables, complete bodies and RTTI. A bundled sprite is not necessarily
constructed by the Area: the two geese classes have no lifecycle construction.
Normal Carrot Seeds selector 1 is a Seed, not its selector-0 seed box. The Area
does contain an unchecked null-cast failure path; that is not an always-failing
normal entry and this source-only test does not implement a bug correction.
"""
import hashlib
import os
from pathlib import Path
import struct
import unittest

import pefile
from server.petz.assets import PeFile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

BASE = 0x10000000
GAME = Path(os.environ.get('PETZ_GAME_DIR', r'D:\Others\Petz 5'))
SHA = '3648acbad9c0cf02f4ebc93ca745dd267264668358a227c9cf9988a8210d0d63'
BODIES = {
    0x2360: (217, '4ce4b6603b37e3bb25372b14a451ef140b00a501011438bf314e22c28415c7e1'),
    0x24e0: (21, '42c044e1ab9e193a6bd0736e73119213032a354c5a123e22ef46f9b3879a8996'),
    0x2500: (1204, 'cab8d5d11fc642000b71be52c3cae9011f02772a71ec086b2feab34f36a4e37f'),
    0x29c0: (742, 'c78476d8a6cca4a800e64776b8816f93b9579d9a8064839cf78120f66adf52fe'),
    0x2cd0: (1681, '15a0b4855b192d20386cc4aff4da237622129478bdb8498aed0795e2038c30b3'),
    0x3700: (750, 'cde524f7c6a5a18d43830f8a5981146fb4b5012ab810a39284079685fd893eed'),
    0x39f0: (83, 'f9d035f882add9ec3067482f5f37825c0c257ca8e0597c82cb92020880bde5df'),
    0x3a50: (343, '45f653815e6617598c25e6079163a770b4a138ca89693c5f7eed92494d075664'),
    0x3d80: (661, '4e6c0b0b2f72721b505afb4c302bde140d4e4cc1d0f88897de48d9ccb246dbe0'),
    0x40b0: (134, '770d7f24cd9df3c56bf23e79d3255340f873b2b79b80535a1080a2707d661af2'),
    0x55e0: (167, 'edd1cbc46739e3fb54e3e34b86470b250d6af3c68a95fe05a0e1803c84e3e38d'),
}


class SnowSceneAreaSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.path = GAME / 'Resource/Area/Snow Scene.env'
        if not cls.path.is_file():
            raise unittest.SkipTest('Original Snow Scene.env required')
        cls.pe = pefile.PE(str(cls.path))
        cls.exe = pefile.PE(str(GAME / 'Petz 5.exe'))
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)
        cls.exports = {x.ordinal: x for x in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.imports = {x.address: (x.name or cls.exports[x.ordinal].name)
                       for lib in cls.pe.DIRECTORY_ENTRY_IMPORT for x in lib.imports}

    def asm(self, start, end):
        return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(
            self.pe.get_data(start, end-start), BASE+start)]

    def string(self, rva):
        return self.pe.get_data(rva, 128).split(b'\0')[0].decode('ascii')

    def test_deleting_head_only_detaches_host_link_before_download_base(self):
        for start,size,digest in [(0x5de0,11,'e2b7de36cac49b2ac6baeb48681045fcf84553ae44af62956e7628a3f70931bb'),(0x2460,53,'4b97231a24a4f268ac086e1f6d70d8c0ebb0d71e61d7b078eed8d1cd96cd5ea0'),(0x24a0,56,'e5fc559ee51ee9f8197ece0998f3fe6b3c22fac0549a6f8e304791b6faaf459d')]:
            self.assertEqual(hashlib.sha256(self.pe.get_data(start,size)).hexdigest(),digest)
        self.assertEqual(struct.unpack('<I',self.pe.get_data(0x873c,4))[0],BASE+0x5de0)
        self.assertEqual(self.asm(0x5de0,0x5deb),['sub ecx, 0x200','jmp 0x10002460'])
        self.assertIn('lea eax, [ecx + 0x184]',self.asm(0x24a0,0x24d8))
        self.assertEqual(self.imports[BASE+0x74c8],b'??1DownloadArea@@UAE@XZ')

    def test_world_boundary_complete_wrapper_extends_only_top(self):
        self.assertEqual(self.pe.get_data(0x2cb0,27).hex(), '568b74240856ff15e47400108b46040518fcffff8946045ec20400')
        self.assertEqual(self.imports[BASE+0x74e4], b'?GetWorldBoundary@Area@@UBEXAAU?$XTRect@HJ@@@Z')

    def test_descriptor_clones_and_goal_utility_are_complete_native_owners(self):
        bodies = [(13184, 87, '7e54100ce4e1bfef57adcd9293d82de45e299e4e692843c2238914dca3400775'), (13328, 87, '5ed33100258d6a862a395bbbcce781339b798105332efe0743857d11ab7e4d93'), (13472, 87, '001e29adc1d1c5934a2ae241e6c1538a6f35ea1da99989ab10603fb0c0690a52'), (13616, 87, '98dea43be5e555043b9b4745444f2facf65306ce361bb5a863e8cf9cd1237b42'), (13792, 87, '164d4e45712b4fc90083d53e659327558ccbc53eccc6b6db2d4d323a818a2c47'), (13744, 46, '62e24b653b580c70ab6237716632747987dbb810c66195edb0ebc4cc430c1b8b'), (14016, 41, '70a300a2a86d568906d617f1307de6e43635130899ac4c42a3ef037af6529c80'), (23040, 142, 'f8e91d9109edbfde5dfc5d30e62eb225c383ac3b78c39a4ab6a7cb176813bd46')]
        for start, size, digest in bodies:
            self.assertEqual(hashlib.sha256(self.pe.get_data(start, size)).hexdigest(), digest)
        self.assertEqual(self.imports[BASE+0x73b8], b"?RunUpdate@AlpoSprite@@UAEXXZ")
        self.assertEqual(self.imports[BASE+0x735c], b"??1AlpoSprite@@UAE@XZ")
        self.assertEqual(struct.unpack("<I", self.pe.get_data(0x894c,4))[0], BASE+0x65cc)
        self.assertEqual(self.asm(0x65cc,0x65d2), ["jmp dword ptr [0x100073b8]"])
        self.assertIn("lea ecx, [esi + 0x3c68]",self.asm(0x36c0,0x36e9))
        self.assertEqual(self.pe.get_data(0xb144,8),bytes.fromhex("9a4e9b4e9c4e0162"))
        self.assertEqual(self.pe.get_data(0xb158,4),self.pe.get_data(0xb15c,4))

    def test_host_ids_resolve_installed_breed_metadata_not_lnz_name_guesses(self):
        for relative,expected in [('Catz/Chinchilla Persian.cat',0x3ef),('Dogz/Sheepdog.dog',0x3f9),('Catz/Russian Blue.cat',0x3f1)]:
            data=PeFile(self.path.parent.parent/relative).get('10','1003')
            self.assertEqual(struct.unpack_from('<I',data,0x44)[0],expected)
        body=self.asm(0x3d80,0x3d80+661)
        self.assertIn('push 0x3ef',body)
        self.assertIn('push 0x3f9',body)

    def test_original_identity_exports_and_complete_lifecycle_bodies(self):
        self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(), SHA)
        self.assertEqual({x.name: x.address for x in self.pe.DIRECTORY_ENTRY_EXPORT.symbols},
                         {b'GetDLLVersion': 0x5710, b'GetFilmstrip': 0x56c0,
                          b'GetLoadInfo': 0x55b0, b'GetSprite': 0x55e0})
        for rva, (size, digest) in BODIES.items():
            with self.subTest(rva=hex(rva)):
                raw = self.pe.get_data(rva, size)
                self.assertEqual(hashlib.sha256(raw).hexdigest(), digest)
                self.assertEqual(list(self.md.disasm(raw, BASE+rva))[-1].mnemonic, 'ret')

    def test_actual_area_table_constructor_and_factory(self):
        own = {8: 0x2500, 0x1c: 0x3a50, 0x30: 0x2cd0, 0x7c: 0x24e0,
               0x8c: 0x3700, 0x90: 0x39f0, 0xcc: 0x2440, 0xe8: 0x2450,
               0xf0: 0x2cb0, 0xf4: 0x29c0, 0xf8: 0x4020,
               0x11c: 0x3bb0, 0x138: 0x3d80, 0x13c: 0x40b0}
        for slot, rva in own.items():
            self.assertEqual(struct.unpack('<I', self.pe.get_data(0x8760+slot, 4))[0], BASE+rva)
        factory = self.asm(0x55e0, 0x5687)
        for instruction in ['push 0xcf4', 'call 0x10002360', 'lea esi, [eax + 0xae8]']:
            self.assertIn(instruction, factory)
        ctor = self.asm(0x2360, 0x2439)
        for offset in ['0x694', '0x9bc', '0x9bd']:
            self.assertIn(f'mov byte ptr [esi + {offset}], bl', ctor)
        self.assertIn('mov ebx, 1', ctor)
        self.assertEqual(self.pe.get_data(0x2440, 3), bytes.fromhex('32c0c3'))
        self.assertEqual(self.pe.get_data(0x2450, 3), bytes.fromhex('32c0c3'))

    def test_mode_lairs_and_persistent_behavior_owners(self):
        code = self.asm(0x2cd0, 0x3361)
        self.assertIn('cmp dword ptr [eax + 0x278], 1', code)
        self.assertIn('je 0x10002e97', code)
        self.assertEqual(code.count('call dword ptr [0x10007530]'), 2)
        # Original argument rectangles: [-50,700,-49,701], [1100,275,1101,276].
        self.assertEqual(self.asm(0x2d84, 0x2d92),
                         ['push 0x2bd', 'push -0x31', 'push 0x2bc', 'push -0x32'])
        self.assertEqual(self.asm(0x2e20, 0x2e34),
                         ['push 0x114', 'push 0x44d', 'push 0x113', 'push 0x44c'])
        self.assertIn('mov dword ptr [ebp + 0xcb4], esi', code)
        self.assertIn('mov dword ptr [ebp + 0xcb8], esi', code)
        self.assertEqual(self.string(0xb9b4), 'ActCold')
        self.assertEqual(self.string(0xb9a8), 'RunAndSlide')
        # No geese constructors in either one-time or per-visit initialization.
        for call in ['call 0x10001ae0', 'call 0x10001eb0']:
            self.assertNotIn(call, code + self.asm(0x3700, 0x39ee))

    def test_first_fill_adds_coal_and_sled_only_when_not_explicit(self):
        code = self.asm(0x3a50, 0x3ba7)
        self.assertEqual(self.string(0xba14), 'Coal Bag')
        self.assertEqual(self.string(0xba0c), 'Sled')
        self.assertIn('mov al, byte ptr [esp + 0x38]', code)
        self.assertIn('jne 0x10003b9e', code)
        self.assertEqual(code.count('call dword ptr [edx + 0x20]'), 2)
        self.assertEqual(code.count('call ebx'), 4)
        self.assertEqual([x for x in code if x.startswith('push 0x1000ba')],
                         ['push 0x1000ba14', 'push 0x1000ba0c'])

    def test_per_visit_snow_optional_smoke_lights_and_separate_seed(self):
        code = self.asm(0x3700, 0x39ee)
        self.assertEqual(code.count('push 0x3c74'), 3)
        self.assertIn('call 0x10006830', code)
        self.assertEqual(self.imports[BASE+0x7550], b'??0Sprite_Snow@@QAE@XZ')
        self.assertIn('call 0x10001770', code)  # Smoke's conditional constructor.
        self.assertIn('mov dword ptr [edi], 0x100076f0', code)  # SnowLites inlined ctor.
        for offset in ['0xae4', '0xce0', '0xce4']:
            self.assertTrue(any(x.startswith(f'mov dword ptr [esi + {offset}],') for x in code))
        self.assertEqual(code.count('call dword ptr [0x10007014]'), 3)
        self.assertEqual(self.string(0xb9fc), 'Carrot Seeds')
        self.assertIn('push 1', self.asm(0x3990, 0x39a8))
        cleanup = self.asm(0x39f0, 0x3a43)
        self.assertEqual(sum(x.startswith('call dword ptr [') for x in cleanup), 3)
        for offset in ['0xae4', '0xce0', '0xce4']:
            self.assertIn(f'mov dword ptr [esi + {offset}], 0', cleanup)
        self.assertEqual(self.asm(0x24e3, 0x24eb),
                         ['mov eax, dword ptr [esi]', 'call dword ptr [eax + 0x13c]'])

    def test_carrot_selector_is_a_seed_but_failed_cast_is_unconditionally_dereferenced(self):
        carrot = pefile.PE(str(GAME / 'Resource/Toyz/Carrot Seeds.toy'))
        table = struct.unpack('<5I', carrot.get_data(0x21ec, 20))
        self.assertEqual(table[:2], (BASE+0x20e7, BASE+0x2169))
        branch = [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(carrot.get_data(0x2169, 0x1f), BASE+0x2169)]
        self.assertIn('call 0x10001110', branch)
        def type_name(root):
            locator = struct.unpack('<I', carrot.get_data(root-4, 4))[0]-BASE
            descriptor = struct.unpack('<I', carrot.get_data(locator+12, 4))[0]-BASE
            return carrot.get_data(descriptor+8, 64).split(b'\0')[0]
        self.assertEqual(type_name(0x35b8), b'.?AVSprite_Seed_C1@@')
        self.assertEqual(type_name(0x3964), b'.?AVSprite_SBox_C1@@')
        code = self.asm(0x39bf, 0x39df)
        self.assertIn('je 0x100039ce', code)
        self.assertIn('mov byte ptr [eax + 0x3c68], 0', code)
        self.assertIn('mov ecx, dword ptr [eax + 0x3c24]', code)
        self.assertIn('call dword ptr [0x1000738c]', code)


if __name__ == '__main__':
    unittest.main()
