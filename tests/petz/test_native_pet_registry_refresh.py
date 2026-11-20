"""Original FixUpVersionIIPetz and inherited portrait/destructor evidence."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original refresh evidence')
class NativePetRegistryRefreshEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        cls.body = cls.pe.get_data(0xdaf00, 566)
        cls.instructions = {i.address: (i.mnemonic, i.op_str) for i in
                            Cs(CS_ARCH_X86, CS_MODE_32).disasm(cls.body, 0x4daf00)}

    def test_complete_body_and_three_live_virtual_dispatches(self):
        self.assertEqual(sha256(self.body).hexdigest(),
                         'd5c1dc53c7c87df614cdbec09478b34e9bb3025412dac143e93cae0faca31e73')
        expected = {
            0x4daf15: ('sub', 'esp, 0x18'),
            0x4db091: ('mov', 'edx, dword ptr [edi]'),
            0x4db09b: ('call', 'dword ptr [edx + 0x468]'),
            0x4db0a1: ('mov', 'edx, dword ptr [edi]'),
            0x4db0a3: ('push', '0xf3'),
            0x4db0aa: ('call', 'dword ptr [edx + 0x474]'),
            0x4db0d3: ('mov', 'edx, dword ptr [edi]'),
            0x4db0d9: ('call', 'dword ptr [edx]'),
        }
        for address, instruction in expected.items():
            self.assertEqual(self.instructions[address], instruction)

    def test_flags_capture_precedes_delete_and_each_publication_reloads_vector(self):
        expected = {
            0x4db0b5: ('mov', 'ebx, dword ptr [esi + eax + 0x314]'),
            0x4db0ca: ('or', 'ah, 2'),
            0x4db0e3: ('or', 'bh, 0xc'),
            0x4db0e6: ('mov', 'eax, dword ptr [0x66aa00]'),
            0x4db0eb: ('mov', 'dword ptr [esi + eax + 0x314], ebx'),
            0x4db0f2: ('mov', 'ecx, dword ptr [0x66aa00]'),
            0x4db0f8: ('mov', 'dword ptr [esi + ecx + 0x318], 0xacb0003'),
            0x4db107: ('mov', 'ecx, dword ptr [0x66aa04]'),
        }
        for address, instruction in expected.items():
            self.assertEqual(self.instructions[address], instruction)

    def test_inherited_portrait_and_deleting_slots_are_existing_native_bodies(self):
        for table, deleting in [(0x5b7e28, 0x4cfea0), (0x5b88c0, 0x4d3ef0), (0x5b92d8, 0x4d3ef0)]:
            for slot, target in [(0, deleting), (0x468, 0x594306), (0x474, 0x4d3620)]:
                self.assertEqual(struct.unpack('<I', self.pe.get_data(table - 0x400000 + slot, 4))[0], target)
        # Base468 is purecall: the actual downloaded breed supplies initNormal.


if __name__ == '__main__':
    unittest.main()
