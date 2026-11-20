"""Exact SnowLites/Smoke bodies, dispatch, frame ownership and native cadence."""
import hashlib
import os
from pathlib import Path
import struct
import unittest

import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

BASE = 0x10000000
GAME = Path(os.environ.get('PETZ_GAME_DIR', r'D:\Others\Petz 5'))
BODIES = {
    0x1110: (212, 'a3af95a1e3e70eb2ee92c94e7addcbdbf1b3735a33f14f0b585ff6f0940cf03e'),
    0x1770: (218, 'cd55886e88b833f755572ef4267d977df334dd9a90caa078174a9f8e7445efb0'),
    0x1200: (43, 'bb382d8cc33bc327ded2d91b3d3063d12a003fde028df30ca9c581399a70f3f0'),
    0x1230: (52, 'e81307fcf3e830623e5a00d9ac3f2762e63ac40aecf85876d61727ae3df2d67c'),
    0x1860: (43, 'bb382d8cc33bc327ded2d91b3d3063d12a003fde028df30ca9c581399a70f3f0'),
    0x1890: (6, '76131293cb7f37b4ab1995929dec60d950523f0ac110ac49ab99c76d3da9d36c'),
    0x1270: (39, '983bde28623b548cf968597b8cd590c066d99753d4c84a9257cfa03500b698a7'),
    0x12a0: (336, 'c74ed4a986adb5232188d2167096db1db125e4a029592ab2570ec103f27639d8'),
    0x18a0: (391, '678a501d9ade08b0b2b83e43eac9479270324a3918171111b6e9facc4f87eaba'),
    0x1420: (140, 'c13eb2c226015b9e17754afa72c270fe12eaee551fd9b6c515b71314370c0ec3'),
    0x1a30: (176, '48b8b3ad469c22b74c9bcd9710cfb9f779a7f6cc740f23fc72e3763d98331666'),
    0x13f0: (32, 'ba53a32507acd9b7037b66e36aca7cc70ba482be42fb2fdf62c206b002f2559f'),
}


class SnowScenePropsSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.path = GAME / 'Resource/Area/Snow Scene.env'
        if not cls.path.is_file():
            raise unittest.SkipTest('Original Snow Scene.env required')
        cls.pe = pefile.PE(str(cls.path))
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def asm(self, start, size):
        return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.pe.get_data(start, size), BASE+start)]

    def test_exact_complete_bodies_and_original_module(self):
        self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(),
                         '3648acbad9c0cf02f4ebc93ca745dd267264668358a227c9cf9988a8210d0d63')
        for rva, (size, digest) in BODIES.items():
            with self.subTest(rva=hex(rva)):
                raw = self.pe.get_data(rva, size)
                self.assertEqual(hashlib.sha256(raw).hexdigest(), digest)
                self.assertIn(list(self.md.disasm(raw, BASE+rva))[-1].mnemonic, ['ret', 'jmp'])

    def test_tables_layout_constructor_flags_and_destructor_asymmetry(self):
        for root, host, vb, hv, dtor, identity, init, update in [
                (0x76f0, 0x76bc, 0x79d4, 0x79cc, 0x1200, 0x11f0, 0x12a0, 0x1420),
                (0x7da8, 0x7d74, 0x808c, 0x8084, 0x1860, 0x1850, 0x18a0, 0x1a30)]:
            for slot, value in [(0, dtor), (0x188, identity), (0x2d8, init)]:
                self.assertEqual(struct.unpack('<I', self.pe.get_data(root+slot, 4))[0], BASE+value)
            self.assertEqual(struct.unpack('<I', self.pe.get_data(host+8, 4))[0], BASE+update)
            self.assertEqual(struct.unpack('<ii', self.pe.get_data(vb, 8)), (-0x130, 0x3b38))
            self.assertEqual(struct.unpack('<ii', self.pe.get_data(hv, 8)), (-4, 0x834))
            self.assertEqual(self.pe.get_data(identity, 5), bytes.fromhex('66b8d100c3'))
        self.assertNotIn('mov byte ptr [esi + 0x366a], bl', self.asm(0x1110, 212))
        self.assertIn('mov byte ptr [esi + 0x366a], bl', self.asm(0x1770, 218))
        self.assertEqual(self.asm(0x1890, 6), ['jmp dword ptr [0x1000735c]'])
        self.assertIn('mov dword ptr [ecx], 0x100076f0', self.asm(0x1230, 52))

    def test_all_three_snow_actors_inherit_complete_noop_fixrects(self):
        exe = pefile.PE(str(GAME / 'Petz 5.exe'))
        exports = {s.ordinal: s for s in exe.DIRECTORY_ENTRY_EXPORT.symbols}
        imports = {s.address: s for library in self.pe.DIRECTORY_ENTRY_IMPORT
                   for s in library.imports}
        for root in [0x76f0, 0x7da8]:
            with self.subTest(root=hex(root)):
                self.assertEqual(struct.unpack('<I', self.pe.get_data(root + 0x1ac, 4))[0],
                                 BASE + 0x62ae)
        self.assertEqual(self.pe.get_data(0x62ae, 6), bytes.fromhex('ff25a4710010'))
        self.assertEqual(imports[BASE + 0x71a4].ordinal, 4037)
        self.assertEqual(exports[4037].name, b'?FixRects@AlpoSprite@@UAEX_N@Z')
        self.assertEqual(exports[4037].address + exe.OPTIONAL_HEADER.ImageBase, 0x4ad580)
        self.assertEqual(struct.unpack('<I', exe.get_data(0x5bc5a8 - 0x400000 + 0x1ac, 4))[0],
                         0x4ad580)
        self.assertEqual(exe.get_data(0x4ad580 - 0x400000, 3), bytes.fromhex('c20400'))

    def test_library_capture_frame_offsets_and_group_names(self):
        lights = self.asm(0x12a0, 336)
        smoke = self.asm(0x18a0, 391)
        for instruction in ['sub esp, 0x444', 'mov dword ptr [esp + 0xc], edi',
                            'lea ecx, [esp + 0x2c]', 'lea edx, [esp + 0x10]']:
            self.assertIn(instruction, lights)
        self.assertLess(lights.index('call dword ptr [eax + 8]'), lights.index('mov edi, dword ptr [esi]'))
        self.assertEqual(lights[lights.index('call dword ptr [0x100073a4]')-2:lights.index('call dword ptr [0x100073a4]')], ['push ebx', 'mov ecx, edi'])
        for instruction in ['sub esp, 0x464', 'mov dword ptr [esp + 0x18], edi',
                            'lea ecx, [esp + 0x48]', 'mov eax, dword ptr [esi + 4]']:
            self.assertIn(instruction, smoke)
        self.assertLess(smoke.index('call dword ptr [edi + 0x1f4]'), smoke.index('call dword ptr [edx + 8]'))
        for rva, expected in [(0xb638, 'SnowLites'), (0xb6f0, 'Smoke'),
                              (0xb5f8, 'snowscenelites'), (0xb6ac, 'SmokeDay'), (0xb6b8, 'SmokeNight'),
                              (0xb608, r'\Art\Sprites\Area\SnowScene\SnowLitesNight.spr'),
                              (0xb6c4, r'\Art\Sprites\Area\SnowScene\SnowSmoke.spr')]:
            self.assertEqual(self.pe.get_data(rva, len(expected)+1), expected.encode()+b'\0')

    def test_visibility_shared_smoke_statics_and_third_tick_cadence(self):
        lights = self.asm(0x1420, 140)
        smoke = self.asm(0x1a30, 176)
        self.assertIn('call dword ptr [0x100073b8]', lights)
        self.assertNotIn('call dword ptr [0x100073b8]', smoke)
        for instruction in ['mov cl, byte ptr [0x1000bba0]', 'mov byte ptr [0x1000bb78], al',
                            'mov eax, dword ptr [eax + 0x368]', 'mov ecx, 3', 'cdq ', 'idiv ecx']:
            self.assertIn(instruction, smoke)
        self.assertEqual(self.pe.get_data(0xbb78, 1), b'\0')
        self.assertEqual(self.pe.get_data(0xbba0, 1), b'\0')
        draw = self.asm(0x1270, 39)
        self.assertLess(draw.index('je 0x10001294'), draw.index('call dword ptr [0x10007360]'))
        self.assertIn('mov al, byte ptr [ecx + 0x3c60]', draw)

    def test_single_stage_native_eh_cleans_only_pending_owner(self):
        for handler, info, table, cleanup in [(0x691e, 0x9ec0, 0x9ee0, 0x6900),
                                               (0x693e, 0x9ee8, 0x9f08, 0x6930),
                                               (0x69be, 0x9f60, 0x9f80, 0x69a0),
                                               (0x69de, 0x9f88, 0x9fa8, 0x69d0)]:
            self.assertEqual(self.asm(handler, 10), [f'mov eax, {hex(BASE+info)}', 'jmp 0x10005ebc'])
            self.assertEqual(struct.unpack('<III', self.pe.get_data(info, 12)), (0x19930520, 1, BASE+table))
            self.assertEqual(struct.unpack('<iI', self.pe.get_data(table, 8)), (-1, BASE+cleanup))
        for cleanup in [0x6900, 0x69a0]:
            self.assertEqual(self.pe.get_data(cleanup, 30), bytes.fromhex('8b45ec83e00185c00f840f0000008b4df081c1683c0000ff2548730010c3'))
        for cleanup, offset in [(0x6930, '0x450'), (0x69d0, '0x460')]:
            self.assertEqual(self.asm(cleanup, 14), [f'mov eax, dword ptr [ebp - {offset}]', 'push eax', 'call 0x10005700', 'pop ecx', 'ret '])


if __name__ == '__main__':
    unittest.main()
