"""Complete original Wanted Poster bodies, inheritance and persistence quirks."""
import hashlib
import os
from pathlib import Path
import struct
import unittest

import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

BASE = 0x10000000
BODIES = {
    0x3430: (265, 'c472754526c8017c3b728db7147fc76d0681206b4b38b6ea703fb651b5cc814a'),
    0x3550: (61, '2499f1ec2b0e16c484d9e1472048e30ba343119f1a4e915d25a44f487a6326fe'),
    0x3590: (301, '0f83ba099645b41688715fcc26412fc6a30f728c9631716c0a4420828cd21423'),
    0x36c0: (555, '328d3b027704ecc9272d44486cd49cce9da73f86f23468ad9795a41cdb0caa81'),
    0x38f0: (543, '1974449e683b42f9d77f80cecd355d1b3156f2a2c961ba779783faf283cdd297'),
    0x3b10: (285, 'ee80c32ae23366162935cd9130276364f282bb14b40d2a76d189e6c2d24ca9d9'),
}


class WildWestPosterSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        game = Path(os.environ.get('PETZ_GAME_DIR', r'D:\Others\Petz 5'))
        cls.path = game / 'Resource/Area/Wild West.env'
        if not cls.path.is_file():
            raise unittest.SkipTest('Original Wild West.env required')
        cls.pe = pefile.PE(str(cls.path))
        cls.exe = pefile.PE(str(game / 'Petz 5.exe'))
        cls.exports = {s.ordinal: s for s in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        cls.imports = {s.address: s for d in cls.pe.DIRECTORY_ENTRY_IMPORT for s in d.imports}
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def asm(self, rva):
        return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.pe.get_data(rva, BODIES[rva][0]), BASE+rva)]

    def test_complete_module_bodies(self):
        self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(),
                         '8b32f3148700a9857a1351760fe33fa1d34d44b1f9f3ec67a3bfc225bac2018c')
        for rva, (size, digest) in BODIES.items():
            with self.subTest(rva=hex(rva)):
                raw = self.pe.get_data(rva, size)
                self.assertEqual(hashlib.sha256(raw).hexdigest(), digest)
                self.assertEqual(list(self.md.disasm(raw, BASE+rva))[-1].mnemonic, 'ret')

    def test_exact_overrides_and_picture_inheritance(self):
        for slot, body in [(0, 0x3550), (0x188, 0x3540), (0x1ac, 0x38f0)]:
            self.assertEqual(struct.unpack('<I', self.pe.get_data(0xaac8+slot, 4))[0], BASE+body)
        self.assertEqual(struct.unpack('<I', self.pe.get_data(0xaa94, 4))[0], BASE+0x3b10)
        self.assertEqual(struct.unpack('<iiii', self.pe.get_data(0xadc4, 16)), (-4, 0xbec, -0x130, 0x3ef0))
        for iat, name, address in [(0x943c, b'??0Sprite_Pict@@QAE@XZ', 0x49f370),
                                   (0x9440, b'??1Sprite_Pict@@UAE@XZ', 0x49f4c0)]:
            symbol = self.exports[self.imports[BASE+iat].ordinal]
            self.assertEqual(symbol.name, name)
            self.assertEqual(symbol.address+self.exe.OPTIONAL_HEADER.ImageBase, address)
        ctor = self.asm(0x3430)
        self.assertIn('add edx, 0x4020', ctor)
        self.assertIn('mov byte ptr [edx + 0x365d], 0', ctor)

    def test_original_geometry_next_frame_and_unused_filename_comparison(self):
        geometry = self.asm(0x38f0)
        self.assertIn('sub esp, 0x90', geometry)
        self.assertIn('add edx, 1', geometry)
        self.assertEqual(geometry.count('call dword ptr [0x100093d4]'), 2)
        dtor = self.asm(0x3590)
        self.assertIn('movsx ecx, byte ptr [eax + 0x3c78]', dtor)
        self.assertIn('cmp ecx, 0x2f30', dtor)
        self.assertLess(dtor.index('call dword ptr [0x10009448]'), dtor.index('mov byte ptr [edx + 0x366a], 0'))
        self.assertLess(dtor.index('mov byte ptr [edx + 0x366a], 0'), dtor.index('call dword ptr [0x10009440]'))
        self.assertEqual(self.pe.get_string_at_rva(0x9658), b"%s %d's PictFile")
        self.assertEqual(self.pe.get_string_at_rva(0xd9d8), b'Hanging')
        self.assertEqual(self.pe.get_string_at_rva(0xda08), b'WantedA')

    def test_click_has_no_base_input_and_queues_the_original_partial_notice(self):
        clicks = self.asm(0x3b10)
        self.assertIn('sub esp, 0x18', clicks)
        self.assertIn('call dword ptr [eax + 0x194]', clicks)
        self.assertNotIn('call dword ptr [0x10009080]', clicks)
        raw = self.exe.get_data(0x9f7c0, 43)
        self.assertEqual(hashlib.sha256(raw).hexdigest(), '70ea9e308a539a7ce1d0f7725eb71bc7a73bfcf7a6e276596824a2a6ebb303d2')
        body = [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(raw, 0x49f7c0)]
        self.assertIn('sub esp, 0x14', body)
        self.assertIn('mov dword ptr [esp + 8], 0xd', body)
        self.assertIn('mov dword ptr [esp + 0x14], esi', body)
        self.assertIn('call 0x406280', body)
