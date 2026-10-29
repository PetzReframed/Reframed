"""Read-only original DirSpyTask::UpdateAdoptedPets body and EH evidence."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original rescan evidence')
class NativeAdoptedPetsDirectoryUpdateEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        cls.body = cls.pe.get_data(0x1c510, 3954)
        cls.ops = {i.address: (i.mnemonic, i.op_str) for i in Cs(CS_ARCH_X86, CS_MODE_32).disasm(cls.body, 0x41c510)}

    def check(self, expected):
        for address, instruction in expected.items():
            self.assertEqual(self.ops[address], instruction, hex(address))

    def test_whole_body_frame_header_only_validator_and_complete_cleanup(self):
        self.assertEqual(sha256(self.body).hexdigest(), '388111ef9458ed2f9e9bb46eb7705b55d972ddbe02cc204d0d8d71641e389128')
        self.check({0x41c51e: ('mov', 'eax, 0x5cda4'), 0x41c53a: ('call', '0x478420'),
                    0x41c552: ('call', '0x4c8f70'), 0x41c564: ('call', '0x463ff0'),
                    0x41c570: ('mov', 'al, byte ptr [esi + 0x15]'),
                    0x41c62e: ('push', '1'), 0x41c649: ('mov', 'byte ptr [esp + 0x5cdd0], 2'),
                    0x41c651: ('call', '0x4d8eb0'), 0x41c673: ('call', '0x4da2e0'),
                    0x41c696: ('call', '0x4d8060'), 0x41c6bb: ('call', '0x4d8060'),
                    0x41c72a: ('call', '0x4d7d40'), 0x41d464: ('call', '0x478450'),
                    0x41d47f: ('ret', '4')})

    def test_identity_is_session_or_guid_and_only_copied_identity_changes_guid_qpc(self):
        self.check({0x41c7dd: ('mov', 'ebx, dword ptr [0x5a743c]'),
                    0x41c81e: ('je', '0x41c854'), 0x41c835: ('call', 'ebx'),
                    0x41c839: ('jne', '0x41c854'), 0x41c858: ('je', '0x41cce8'),
                    0x41c8df: ('call', '0x46cfa0'), 0x41c8e9: ('call', '0x4ac930'),
                    0x41c96c: ('call', 'dword ptr [0x5a7150]'),
                    0x41c97b: ('mov', 'dword ptr [ebp + 0x9bc], eax'),
                    0x41ccf3: ('jne', '0x41d2e7'), 0x41cdc0: ('mov', 'ebx, 2'),
                    0x41cdec: ('push', '0x63b79c'), 0x41cdf2: ('call', 'dword ptr [0x5a7394]')})
        self.assertEqual(self.pe.get_data(0x23b79c, 3), b'rb\0')
        self.assertEqual(self.pe.get_data(0x23be54, 5), b'%s%d\0')
        self.assertEqual(self.pe.get_data(0x23be5c, 12), b'%s\\%s%d.pet\0')

    def test_offspring_branches_have_distinct_breed_and_live_reference_semantics(self):
        self.check({0x41cae9: ('call', '0x4bb9b0'), 0x41cb1e: ('call', '0x4c9140'),
                    0x41cb23: ('mov', 'eax, dword ptr [ebx + ebp]'),
                    0x41cb26: ('mov', 'byte ptr [eax + 0x5bbb2], 1'),
                    0x41cb8e: ('call', 'dword ptr [0x5a743c]'),
                    0x41cbb1: ('call', '0x46cfa0'), 0x41cbf4: ('mov', 'eax, dword ptr [eax + 0xc]'),
                    0x41d002: ('call', '0x4ac930'), 0x41d04c: ('mov', 'byte ptr [edx + 0x5bbb2], 1'),
                    0x41d0b4: ('call', 'dword ptr [0x5a743c]'),
                    0x41d0d7: ('call', '0x46cfa0'), 0x41d11a: ('mov', 'eax, dword ptr [eax + 0xc]')})
        calls = [op for a, (mn, op) in self.ops.items() if 0x41cfa4 <= a < 0x41d2c4 and mn == 'call']
        self.assertNotIn('0x4bb9b0', calls)
        self.assertNotIn('0x4c9140', calls)

    def test_save_predicate_and_captured_foreground_post_imports(self):
        self.check({0x41d30e: ('push', '1'), 0x41d310: ('call', '0x4daf00'),
                    0x41d31a: ('mov', 'edi, dword ptr [0x5a7560]'),
                    0x41d325: ('mov', 'esi, dword ptr [0x5a755c]'),
                    0x41d339: ('sub', 'ecx, ebp'), 0x41d33b: ('sub', 'eax, ebx'),
                    0x41d355: ('je', '0x41d3ac'), 0x41d36b: ('call', '0x4da0f0'),
                    0x41d386: ('call', 'edi'), 0x41d3a8: ('call', 'esi'),
                    0x41d3d1: ('call', 'edi'), 0x41d3f3: ('call', 'esi'),
                    0x41d40b: ('call', 'edi'), 0x41d42d: ('call', 'esi')})

    def test_native_exception_states_have_only_automatic_and_unpublished_cleanup(self):
        info = struct.unpack('<8I', self.pe.get_data(0x1d8200, 32))
        self.assertEqual(info[:3], (0x19930520, 10, 0x5d8220))
        states = list(struct.iter_unpack('<iI', self.pe.get_data(0x1d8220, 80)))
        self.assertEqual(states, [(-1,0x594d70),(0,0x594d7b),(1,0x594d86),(1,0x594d91),
                                  (1,0x594d9f),(1,0x594daa),(1,0x594db5),(1,0x594dc3),
                                  (1,0x594dce),(1,0x594dd9)])
        for address, target in [(0x594d76,0x478450),(0x594d81,0x482160),(0x594d8c,0x4d7d40),
                                (0x594da5,0x4acbf0),(0x594db0,0x4acbf0),(0x594dc9,0x4acbf0),(0x594dd4,0x4acbf0)]:
            op = next(Cs(CS_ARCH_X86,CS_MODE_32).disasm(self.pe.get_data(address-0x400000,5),address))
            self.assertEqual((op.mnemonic,op.op_str),('jmp',hex(target)))

if __name__ == '__main__':
    unittest.main()
