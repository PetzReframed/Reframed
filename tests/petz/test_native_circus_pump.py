"""Source-only Pump dependency inventory. No Balloon runtime is substituted."""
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
    0x2400: (307, 'fa4b716c3a260f6bce7c6297abe4b28fb0dc2b8a9c20bb4461ade9730e72b191'),
    0x2540: (43, '6aa28c1d2ab87dcb4781bbb5b774ec5ef21aaac5e126cbf795bf796a1f3baeea'),
    0x2570: (140, '69362f929e1d33a1273af4368631ee50eb239e91b05a58752ea059e03fa21d54'),
    0x2600: (53, 'd2fa1e2a2b4b81506e5a9620b933083aeb34b57a44a2241808361c9ea842300c'),
    0x2640: (259, 'c727be09964c536d863ac998660abaadaea0f34e9541434aa7feab0c3893ce52'),
    0x2750: (17, '808966151bdbc9f323d7cc726367841c2ade1a0ecbc90c8fdd9950e9fb0aa2c3'),
    0x2770: (178, '86c44e3a44c96add7b8b7e3e5bc109d15be36dbee3b83822b41b01159a3cde14'),
    0x2830: (350, 'f89b67912e2113c5befced6f1bc30069b62b4b1a5855c0fc1767004406df025f'),
}


class CircusPumpSource(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.path = GAME / 'Resource/Area/Circus.env'
        if not cls.path.is_file():
            raise unittest.SkipTest('Original Circus.env required')
        cls.pe = pefile.PE(str(cls.path))
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def asm(self, rva, size):
        return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.pe.get_data(rva, size), BASE+rva)]

    def test_complete_pump_bodies_canonical_tables_and_moved_head(self):
        self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(), '3e38b03c3bc5c99e71a8027bbc93da3d1759b0eeafd5387427b52cfdcd632768')
        for rva, (size, digest) in BODIES.items():
            self.assertEqual(hashlib.sha256(self.pe.get_data(rva, size)).hexdigest(), digest)
            self.assertEqual(list(self.md.disasm(self.pe.get_data(rva, size), BASE+rva))[-1].mnemonic, 'ret')
        for location, target in [(0x6d0c, 0x2540), (0x6cd8, 0x2830), (0x6ce0, 0x2640), (0x6cc0, 0x2750)]:
            self.assertEqual(struct.unpack('<I', self.pe.get_data(location, 4))[0], BASE+target)
        self.assertEqual(struct.unpack('<iiii', self.pe.get_data(0x6fec, 16)), (-4, 0x844, -0x130, 0x3b48))
        ctor = self.asm(0x2400, 307)
        self.assertIn('mov dword ptr [esi + 0x3c70], 0x14', ctor)
        self.assertIn('lea eax, [esi + 0x3c78]', ctor)

    def test_actual_balloon_choices_and_required_toy_interface_casts(self):
        for offset, name in enumerate(['Red', 'Green', 'Blue']):
            address = struct.unpack('<I', self.pe.get_data(0x9144+4*offset, 4))[0]
            self.assertEqual(self.pe.get_string_at_rva(address-BASE), f'\\Resource\\Toyz\\{name} Balloon.toy'.encode())
        for rva, name in [(0x9580, b'.?AVXDownload@@'), (0x9778, b'.?AVToySprite@@'), (0x9758, b'.?AVBalloonInterface@@')]:
            self.assertEqual(self.pe.get_string_at_rva(rva+8), name)
        update = self.asm(0x2640, 259)
        self.assertEqual(update.count('call dword ptr [0x10006008]'), 1)
        self.assertIn('mov ecx, 3', update)
        self.assertLess(update.index('call dword ptr [edx + 0x2d8]'), update.index('call dword ptr [0x1000634c]'))
        self.assertLess(update.index('call dword ptr [0x1000634c]'), update.index('call dword ptr [edx + 4]'))
        self.assertIn('mov dword ptr [esp + 0x18], 0x19d', update)
        self.assertIn('mov dword ptr [esp + 0x1c], 0x98', update)
        self.assertLess(update.index('call dword ptr [edx + 4]'), update.index('call dword ptr [0x10006360]'))

    def test_borrowed_interface_detach_and_base_cleanup_not_balloon_deletion(self):
        destructor = self.asm(0x2570, 140)
        self.assertIn('mov ecx, dword ptr [esi + 0x3c6c]', destructor)
        self.assertLess(destructor.index('call dword ptr [edx + 8]'), destructor.index('call dword ptr [0x10006330]'))
        self.assertNotIn('call dword ptr [edx]', destructor)
        self.assertEqual(struct.unpack('<II', self.pe.get_data(0x7e10, 8)), (0xffffffff, BASE+0x5840))
        self.assertEqual(self.asm(0x5840, 8), ['mov ecx, dword ptr [ebp - 0x10]', 'jmp 0x10002290'])
        self.assertEqual(self.asm(0x2750, 17), ['mov dword ptr [ecx + 0xc], 0', 'mov dword ptr [ecx + 0x10], 0x14', 'ret 8'])


if __name__ == '__main__':
    unittest.main()
