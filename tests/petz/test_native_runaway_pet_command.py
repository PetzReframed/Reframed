"""Read-only evidence for Case runaway removal and its original dialog."""
from hashlib import sha256
import os
from pathlib import Path
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original runaway evidence')
class NativeRunawayCommandEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        cls.ops = {}
        for start, size in [(0x415900, 1183), (0x4157b0, 329), (0x401430, 187)]:
            cls.ops.update({i.address: (i.mnemonic, i.op_str) for i in
                            Cs(CS_ARCH_X86, CS_MODE_32).disasm(cls.pe.get_data(start-0x400000, size), start)})

    def check(self, expected):
        for address, instruction in expected.items():
            self.assertEqual(self.ops[address], instruction, hex(address))

    def test_complete_bodies_and_automatic_frames(self):
        for start, size, digest in [
            (0x415900, 1183, '4a31f9b06ed4582fd4676d07b0bbdbc097daee583ed29cf003092a2f19a94b2c'),
            (0x4157b0, 329, '45393384f375f2f299aa51fb59f995675d9a34ad03c1712434d1682673776ae5'),
            (0x401430, 187, '09fcef9f281b36447a5478a2179b3783ac25ae3e172b57150373dbff992359a5')]:
            self.assertEqual(sha256(self.pe.get_data(start-0x400000, size)).hexdigest(), digest)
        self.check({0x415900: ('sub', 'esp, 0x218'), 0x4157b4: ('sub', 'esp, 0x440'),
                    0x401438: ('sub', 'esp, 0x14')})

    def test_runaway_predicate_dialog_then_move_and_collision_search(self):
        self.check({0x41591f: ('mov', 'dx, word ptr [esp + 0x22c]'),
                    0x41592d: ('add', 'ecx, 0x430'), 0x41595f: ('call', '0x4db3b0'),
                    0x415982: ('jne', '0x4159ef'), 0x4159b2: ('push', '0x4157b0'),
                    0x4159c5: ('push', '0xb4'), 0x4159d6: ('call', 'dword ptr [0x5a75b4]'),
                    0x4159f4: ('mov', 'edi, dword ptr [0x5a7324]'),
                    0x415a1a: ('call', 'dword ptr [0x5a7198]'),
                    0x415a83: ('call', 'dword ptr [0x5a719c]'),
                    0x415a91: ('mov', 'ebx, dword ptr [0x5a7394]'),
                    0x415a9f: ('cmp', 'eax, 0xb7'), 0x415aaf: ('mov', 'esi, 2'),
                    0x415ad9: ('call', 'ebx'), 0x415ae3: ('call', 'dword ptr [0x5a738c]'),
                    0x415b36: ('je', '0x415a97')})
        for address, value in [(0x63b97c, b'%s\\RunAway Petz\\\0'),
                               (0x63b740, b'%s\\Adopted Petz\\%s.pet\0'),
                               (0x63b964, b'%s\\RunAway Petz\\%s.pet\0'),
                               (0x63b948, b'%s\\RunAway Petz\\%s%d.pet\0')]:
            self.assertEqual(self.pe.get_data(address-0x400000, len(value)), value)

    def test_erase_uses_same_capacity_new_reference_vector_only_for_middle_row(self):
        self.check({0x415b51: ('mov', 'dword ptr [0x66aa04], eax'),
                    0x415b7c: ('call', 'dword ptr [0x5a7388]'),
                    0x415b90: ('jl', '0x415c55'), 0x415b9c: ('mov', 'dword ptr [0x66aa14], eax'),
                    0x415c55: ('mov', 'eax, dword ptr [0x66aa18]'),
                    0x415c68: ('call', '0x463ff0'), 0x415c77: ('mov', 'dword ptr [0x66aa10], eax'),
                    0x415c89: ('call', '0x41b3a0'), 0x415cd5: ('add', 'ebp, 0x1408'),
                    0x415d3f: ('add', 'ebx, 0x1408'), 0x415d70: ('call', 'dword ptr [edx + 8]')})

    def test_failed_move_uses_system_detail_and_two_parameter_error(self):
        self.check({0x415bc2: ('call', 'esi'), 0x415be2: ('mov', 'ebx, 0x104'),
                    0x415bf9: ('call', 'esi'), 0x415c0a: ('push', '0x400'),
                    0x415c12: ('push', '0x1000'), 0x415c17: ('call', 'dword ptr [0x5a71a4]'),
                    0x415c25: ('push', '0x84a50000'), 0x415c2a: ('push', '0x1595'),
                    0x415c33: ('push', '0x1594'), 0x415c3e: ('push', '0x28'),
                    0x415c40: ('call', '0x401430'), 0x415c48: ('xor', 'al, al')})

    def test_dialog_uses_original_text_arguments_palette_and_clean_end(self):
        self.check({0x4157ba: ('cmp', 'eax, 0x110'), 0x4157c9: ('sub', 'eax, 0xf'),
                    0x415805: ('mov', 'esi, dword ptr [0x5a70c8]'),
                    0x41580f: ('call', 'esi'), 0x415818: ('call', 'dword ptr [0x5a70cc]'),
                    0x415826: ('call', 'esi'), 0x415853: ('push', '0x492'),
                    0x415880: ('call', '0x4db140'), 0x415897: ('call', 'dword ptr [0x5a7324]'),
                    0x4158d2: ('and', 'eax, 0xffff'), 0x4158e4: ('call', '0x401ef0')})

    def test_two_parameter_wrapper_defers_after_both_copies_and_reloads_error(self):
        self.check({0x40144b: ('call', '0x490050'), 0x40145f: ('call', '0x490050'),
                    0x401464: ('mov', 'al, byte ptr [0x6587d0]'),
                    0x40149f: ('mov', 'dword ptr [esp + 4], 6'),
                    0x4014a7: ('call', '0x406280'), 0x4014ac: ('mov', 'eax, dword ptr [0x6696c0]'),
                    0x4014b1: ('mov', 'dword ptr [0x658688], eax'),
                    0x4014ca: ('mov', 'eax, 0x10'), 0x4014df: ('call', '0x401000')})


if __name__ == '__main__':
    unittest.main()
