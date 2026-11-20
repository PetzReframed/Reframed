"""Original Wild West LocalProp and Door complete bodies and reached imports."""
import hashlib
import os
from pathlib import Path
import struct
import unittest

import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

BASE = 0x10000000
BODIES = {
    0x1110: (285, 'b49b8a82e5681d076338f94d901ec5d9236df9d4d3e12e5c891fac8bbbbe2ff5'),
    0x12d0: (321, 'f5fcd6eb5e6f2e21338f6be3ae7e44045f09e8d2ebec46f6806eaf7ebef00b5b'),
    0x2ea0: (254, '708fa06c830f012280983a44966b687879412bf053bc3cb647c1e71b3b27e939'),
    0x2fa0: (61, '6da80c5a31b62cfbc502230530a6dd8da40a73162f5ebbf6ef1919bb28817c25'),
    0x2fe0: (20, 'a2c41dd0fb11bc5af88625046cf0a8f5035dce84cee9d6d6d944e40b9574d6d6'),
    0x3000: (191, '1c5ff07c4c6159a6437f981bdbf50c7279f09ac1f3024ba1018156865b55d4f6'),
    0x30c0: (286, '450414dfcc6a2dfac1030986b6e312e4640bb8d7a32b09bc677f385ed36302cd'),
    0x31e0: (589, '91e1672c10bff4c84ac973e5c01433fa552a819a998795540cf8acfd4b557445'),
}


class WildWestPropsSource(unittest.TestCase):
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

    def test_complete_bodies_and_module(self):
        self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(),
                         '8b32f3148700a9857a1351760fe33fa1d34d44b1f9f3ec67a3bfc225bac2018c')
        for rva, (size, digest) in BODIES.items():
            with self.subTest(rva=hex(rva)):
                raw = self.pe.get_data(rva, size)
                self.assertEqual(hashlib.sha256(raw).hexdigest(), digest)
                self.assertEqual(list(self.md.disasm(raw, BASE+rva))[-1].mnemonic, 'ret')

    def test_door_tables_layout_and_original_padding(self):
        for slot, fn in [(0, 0x2fa0), (0x188, 0x1230), (0x1ac, 0x77a6),
                         (0x1f4, 0x773a), (0x1f8, 0x7734), (0x74, 0x7974)]:
            self.assertEqual(struct.unpack('<I', self.pe.get_data(0xa788+slot, 4))[0], BASE+fn)
        self.assertEqual(struct.unpack('<III', self.pe.get_data(0xa754, 12)),
                         (BASE+0x31e0, BASE+0x75de, BASE+0x30c0))
        self.assertEqual(struct.unpack('<iiii', self.pe.get_data(0xaa60, 16)), (-4, 0x834, -0x130, 0x3b38))
        body = self.asm(0x2ea0)
        self.assertIn('add edx, 0x3c68', body)
        self.assertIn('mov byte ptr [eax + 0x3c60], 0', body)
        self.assertIn('mov byte ptr [ecx + 0x3c62], 0', body)
        self.assertFalse(any('0x3c61' in x for x in body))
        deletion = self.asm(0x2fa0)
        self.assertLess(deletion.index('call 0x10002fe0'), deletion.index('add ecx, 0x3c68'))

    def test_initialization_resource_names_unused_point_and_capture_order(self):
        for rva, text in [(0xd90c, b'Door'), (0xd900, b'doorSwingIn'), (0xd92c, b'doorSwingOut'),
                          (0xd920, b'ClosingIn'), (0xd914, b'ClosingOut'),
                          (0xd8d8, b'\\Art\\Sprites\\Area\\WildWest\\Door_X1.spr'),
                          (0xd89c, b'\\Art\\Sprites\\Area\\WildWest\\Sounds_Area_WildWest_Doors.txt')]:
            self.assertEqual(self.pe.get_string_at_rva(rva), text)
        body = self.asm(0x3000)
        self.assertFalse(any('[ebp + 0x10]' in x for x in body))
        self.assertIn('push 0xffff3abc', body)
        self.assertIn('call dword ptr [eax + 0xc]', body)
        self.assertIn('ret 0xc', body)
        base = self.asm(0x12d0)
        find = base.index('call dword ptr [0x1000939c]')
        self.assertEqual(base[find+1:find+5], ['push eax', 'mov ecx, dword ptr [ebp - 0x1c]',
                         'mov ecx, dword ptr [ecx + 0x3c24]', 'call dword ptr [0x10009398]'])
        for iat, address in [(0x9368, 0x4a7670), (0x9080, 0x4a7070), (0x93e4, 0x4cefd0), (0x9398, 0x435d00)]:
            symbol = self.exports[self.imports[BASE+iat].ordinal]
            self.assertEqual(symbol.address+self.exe.OPTIONAL_HEADER.ImageBase, address)

    def test_input_and_update_order_preserve_native_rng_and_notifications(self):
        clicks, update = self.asm(0x31e0), self.asm(0x30c0)
        self.assertEqual(clicks.count('call dword ptr [0x10009008]'), 2)
        self.assertEqual(update.count('call dword ptr [0x10009008]'), 1)
        self.assertLess(clicks.index('call dword ptr [0x10009080]'), clicks.index('call dword ptr [edx + 0x21c]'))
        self.assertLess(clicks.index('call dword ptr [0x100093e4]'), clicks.index('mov byte ptr [edx + 0x832], 1'))
        self.assertLess(update.index('mov byte ptr [ecx + 0x832], 0'), update.index('call dword ptr [0x100093e4]'))
        self.assertIn('cmp eax, dword ptr [edx + 8]', clicks)
        self.assertIn('jge 0x100032d9', clicks)
        self.assertIn('cmp eax, dword ptr [edx + 0xc]', clicks)
        self.assertEqual(clicks.count('push 0x11'), 1)
        self.assertEqual(update.count('push 0x11'), 1)
