"""Complete original Tumbleweedz bodies and control-flow evidence; no asset writes."""
import hashlib
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class TumbleweedEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        raw = (Path(os.environ['PETZ_GAME_DIR'])/'Resource/Toyz/Tumbleweedz.toy').read_bytes()
        assert hashlib.sha256(raw).hexdigest() == '684625eb16019b5a2a588a9c74b188099ce2b3ae296d81f2e431fcd3ce913066'
        cls.pe = pefile.PE(data=raw)
        cls.md = Cs(CS_ARCH_X86, CS_MODE_32)

    def asm(self, address, size):
        return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.pe.get_data(address, size), 0x10000000+address)]

    def test_complete_bodies(self):
        for address, size, digest in [
            (0x1110,218,'170b656e754f6570663120f7800e8c2305892b1575589680a3dbc028eb1959c9'),
            (0x1220,148,'c8630cf351b5073a69fa083da4b54b63576b2992fc0bc92a176bb75f30e9d929'),
            (0x12c0,214,'55092613e7eebbac0ed570e67a49f1615802640c71865d391e862685b50af6ed'),
            (0x13a0,369,'af5fe159e8874910d8c52eb7cc814bec3e0300b9e78c9e0a306c0141c834e62b'),
            (0x1540,272,'8abd71c8e581978c50cb716af264e31f4a54dca77757dba969f04e94a4bfddac'),
            (0x1650,487,'d2ad88b556102c2e458a01f8dbb506bb7a86b3a2e737efed4f3925dd53c25b90'),
            (0x1840,95,'0ce648520b73c2d303de88a98eadfa043b8e00e4b0ba872faeb61fab6f6b8fd3'),
        ]:
            self.assertEqual(hashlib.sha256(self.pe.get_data(address,size)).hexdigest(),digest,hex(address))
            self.assertTrue(self.asm(address,size)[-1].startswith('ret'),hex(address))

    def test_restoration_rerolls_direction_and_resources_have_no_away_film(self):
        code = self.asm(0x12c0,214)
        self.assertIn('je 0x10001373',code)
        self.assertEqual(self.asm(0x1373,2),['call edi'])
        self.assertIn('mov byte ptr [esi + 0x3c6c], 1',code)
        resources = self.asm(0x13a0,369)
        self.assertIn('sub esp, 0x204',resources)
        self.assertEqual(resources.count('push 0x150'),1)
        self.assertNotIn('mov dword ptr [esi + 0x3c60], ecx',resources)
        self.assertIn('mov dword ptr [esi + 0x3b6c], 0xffff3cb0',resources)
        self.assertIn('mov dword ptr [edi], 0x100037f4',resources)
        self.assertIn('mov dword ptr [edi + 8], 0x100037d0',resources)

    def test_motion_and_sound_captures(self):
        code = self.asm(0x1540,272)
        self.assertIn('sub esp, 0x18',code)
        self.assertIn('mov byte ptr [esi + 0x3669], 0',code)
        self.assertIn('mov dword ptr [esi + 0x3c68], 1',code)
        self.assertIn('mov dword ptr [esi + 0x3c68], 0',code)
        self.assertEqual(self.pe.get_data(0x5220,13),b'RollingRight\0')
        self.assertEqual(self.pe.get_data(0x5230,12),b'RollingLeft\0')
        self.assertEqual(struct.unpack('<d',self.pe.get_data(0x3440,8))[0],3.141592653589793)
        self.assertIn('mov dword ptr [0x10005268], eax',self.asm(0x1000,23))
        self.assertIn('add eax, 0xc',code)
        self.assertIn('mov ecx, 5',code)
        self.assertIn('add eax, 5',code)
        foley=self.asm(0x1840,95)
        self.assertNotIn('call dword ptr [edx + 0x2ac]',foley)
        self.assertIn('mov ecx, 3',foley)

    def test_update_keeps_native_physics_and_offscreen_gates(self):
        code=self.asm(0x1650,487)
        for line in ['call dword ptr [eax + 0x21c]','call dword ptr [0x100033b4]','call dword ptr [edx + 0x2c8]','test ah, 0x40','call 0x10001540','push 0x32','push 0x14','call dword ptr [edx + 0x6c]','call dword ptr [eax + 0x1f8]']:
            self.assertIn(line,code)
        self.assertLess(code.index('call dword ptr [eax + 0x21c]'),code.index('call dword ptr [0x100033b4]'))
        self.assertEqual(sum(line.startswith(('jge 0x10001807','jle 0x10001807')) for line in code),4)


    def test_viewport_left_is_numeric_shell_dword_with_strict_edge_rejection(self):
        self.assertEqual(self.pe.get_data(0x1743, 6).hex(), '81c5ac020000')  # add ebp, 0x2ac
        self.assertEqual(self.pe.get_data(0x1749, 3).hex(), 'ff5228')  # call dword ptr [edx + 0x28]
        self.assertEqual(self.pe.get_data(0x174c, 2).hex(), '8b08')  # mov ecx, dword ptr [eax]
        self.assertEqual(self.pe.get_data(0x174e, 3).hex(), '8b5508')  # mov edx, dword ptr [ebp + 8]
        self.assertEqual(self.pe.get_data(0x1751, 2).hex(), '3bca')  # cmp ecx, edx
        self.assertEqual(self.pe.get_data(0x1753, 6).hex(), '0f8dae000000')  # jge 0x10001807
        self.assertEqual(self.pe.get_data(0x1759, 3).hex(), '8b5004')  # mov edx, dword ptr [eax + 4]
        self.assertEqual(self.pe.get_data(0x175c, 3).hex(), '8b4d0c')  # mov ecx, dword ptr [ebp + 0xc]
        self.assertEqual(self.pe.get_data(0x175f, 2).hex(), '3bd1')  # cmp edx, ecx
        self.assertEqual(self.pe.get_data(0x1761, 6).hex(), '0f8da0000000')  # jge 0x10001807
        self.assertEqual(self.pe.get_data(0x1767, 3).hex(), '8b4808')  # mov ecx, dword ptr [eax + 8]
        self.assertEqual(self.pe.get_data(0x176a, 3).hex(), '8b5500')  # mov edx, dword ptr [ebp]
        self.assertEqual(self.pe.get_data(0x176d, 2).hex(), '3bca')  # cmp ecx, edx
        self.assertEqual(self.pe.get_data(0x176f, 6).hex(), '0f8e92000000')  # jle 0x10001807

    def test_native_film_constructor_unwind_and_destructor_map(self):
        self.assertEqual(struct.unpack('<2I',self.pe.get_data(0x3b38,8)),(0xffffffff,0x10002220))
        self.assertEqual(self.asm(0x2220,14),['mov eax, dword ptr [ebp - 0x210]','push eax','call 0x100019f0','pop ecx','ret '])
        self.assertIn('call dword ptr [0x1000335c]',self.asm(0x19f0,13))
        self.assertEqual(struct.unpack('<2I',self.pe.get_data(0x3b10,8)),(0xffffffff,0x10002200))
        self.assertIn('jmp dword ptr [0x10003360]',self.asm(0x2200,9))


if __name__=='__main__':
    unittest.main()
