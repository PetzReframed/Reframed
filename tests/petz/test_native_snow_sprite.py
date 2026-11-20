"""Sprite_Snow is invisible ground input, separate from precipitation."""
import hashlib
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

BODIES = {
    0x4f0000: (207, 'fa2277c797d8b940fe8a5c5ede0e2d99baed387df31135cc649f19ebf357bbb0'),
    0x4f00d0: (41, '3ce5967f5386f62adcdfcccabd43cd6283478f12118f428476874fc34172c065'),
    0x4f0100: (51, 'f1451901c9816f7707505c8acd10626f4759d5ca412a6b19e94f456301abb9fd'),
    0x4efbc0: (128, '47099aeaae549a0067c44224c853e493d2bc575cf053a7b2c71320b930b947e2'),
    0x4efc40: (197, '76b93b5c2593f7e0a112479aeff34449fb8ce4014f6c3a22626fe39b6538d8d0'),
    0x4efd10: (452, '09f2744b6940bd3bc84459eedf9e5c5714c99b334c6a445ed1a8dc05e6def669'),
    0x4efee0: (284, '934ea00e67357baea03c29b769aa928ea93578b7d8bd901b5f4ac69baea463f9'),
}

class SnowGroundSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.path = Path(os.environ.get('PETZ_GAME_DIR', r'D:\Others\Petz 5')) / 'Petz 5.exe'
        if not cls.path.is_file():
            raise unittest.SkipTest('Original Petz 5.exe required')
        cls.pe = pefile.PE(str(cls.path))
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def data(self, va, n):
        return self.pe.get_data(va-0x400000, n)

    def asm(self, va, n):
        return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.data(va, n), va)]

    def test_original_identity_complete_bodies_and_actual_tables(self):
        self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(), '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
        for va, (size, digest) in BODIES.items():
            with self.subTest(va=hex(va)):
                self.assertEqual(hashlib.sha256(self.data(va, size)).hexdigest(), digest)
        for table, slot, target in [(0x5bc5a8, 0, 0x4f00d0), (0x5bc5a8, 0x74, 0x4cfdc0),
                                    (0x5bc5a8, 0x188, 0x584210), (0x5bc5a8, 0x2d8, 0x4efbc0),
                                    (0x5bc574, 0, 0x4efc40), (0x5bc574, 4, 0x4a7500),
                                    (0x5bc574, 8, 0x588590)]:
            self.assertEqual(struct.unpack('<I', self.data(table+slot, 4))[0], target)
        self.assertEqual(self.data(0x4cfdc0, 3), bytes.fromhex('c21000'))
        self.assertEqual(self.asm(0x588590, 5), ['jmp 0x4a7670'])
        self.assertEqual(struct.unpack('<ii', self.data(0x5bc88c, 8)), (-0x130, 0x3b38))

    def test_ground_initializer_fixed_bounds_and_selector_zero_snowball_creation(self):
        init = self.asm(0x4efbc0, 128)
        for instruction in ['sub esp, 0x440', 'lea ecx, [esp + 0x24]',
                            'mov dword ptr [esi + 0x3b6c], 0xffff15a0',
                            'mov dword ptr [esp + 0xc], 0', 'mov dword ptr [esp + 0x10], 0x12c',
                            'mov dword ptr [esp + 0x14], 0x400', 'mov dword ptr [esp + 0x18], 0x300',
                            'call 0x4cdca0']:
            self.assertIn(instruction, init)
        path = b'\\Resource\\Toyz\\Snowballz.toy\0'
        self.assertEqual(self.data(0x64b2a0, 5), b'Snow\0')
        self.assertEqual(self.data(0x64b2a8, len(path)), path)
        click = self.asm(0x4efc40, 197)
        for instruction in ['call 0x4a7070', 'call 0x4efee0', 'call 0x4efd10',
                            'push 5', 'call 0x45eb20', 'call 0x463600', 'call 0x4cdec0', 'call 0x4ba5a0']:
            self.assertIn(instruction, click)
        self.assertEqual(click[click.index('call 0x463600')-3:click.index('call 0x463600')],
                         ['push 0x64b2a8', 'push 2', 'add edi, 0x2f8'])
        self.assertLess(click.index('mov edi, dword ptr [esi]'), click.index('call 0x4ba5a0'))

    def test_strict_drag_threshold_late_latch_and_live_count_limit(self):
        self.assertEqual(struct.unpack('<d', self.data(0x5b58b8, 8))[0], 20)
        drag = self.asm(0x4efd10, 452)
        self.assertIn('test ah, 0x41', drag)
        self.assertLess(drag.index('fcomp qword ptr [0x5b58b8]'), drag.index('mov byte ptr [esi + 0x3c60], 1'))
        query = self.asm(0x4efee0, 284)
        for instruction in ['sub esp, 0x1c', 'push 8', 'call 0x41b990',
                            'cmp edi, 0x1e', 'push 2', 'call dword ptr [edx + 0x18c]',
                            'cmp eax, 0x33', 'mov eax, dword ptr [esp + 0x14]', 'setl bl']:
            self.assertIn(instruction, query)
        self.assertGreater(query.index('mov eax, dword ptr [esp + 0x14]', query.index('call dword ptr [edx + 0x18c]')),
                           query.index('call dword ptr [edx + 0x18c]'))

    def test_real_three_stage_query_and_constructor_eh_maps(self):
        for handler, info, count, table, rows in [
                (0x59c4c8, 0x5e0570, 3, 0x5e0590, [(-1, 0x59c4b0), (0, 0x59c4b8), (0, 0x59c4c0)]),
                (0x59c4fd, 0x5e05a8, 1, 0x5e05c8, [(-1, 0x59c4e0)])]:
            self.assertEqual(struct.unpack('<I', self.data(handler+1, 4))[0], info)
            self.assertEqual(struct.unpack('<III', self.data(info, 12)), (0x19930520, count, table))
            self.assertEqual(list(struct.iter_unpack('<iI', self.data(table, count*8))), rows)

if __name__ == '__main__':
    unittest.main()
