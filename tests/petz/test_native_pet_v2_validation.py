"""Complete original CheckForValidV2Pet and its stream/checksum/lifetime gates."""
import os
import struct
import unittest
from hashlib import sha256
from pathlib import Path

import capstone
import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class NativePetV2ValidationEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path = Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'
        assert sha256(path.read_bytes()).hexdigest() == '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
        cls.pe = pefile.PE(str(path))
        cls.code = cls.pe.get_data(0xda2e0, 0x312)
        cls.instructions = {i.address: (i.mnemonic, i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32).disasm(cls.code, 0x4da2e0)}

    def test_complete_body_and_exact_automatic_frame(self):
        self.assertEqual(sha256(self.code).hexdigest(), '27d39cb69b092acbdc84a62b425f2921fbcecb24a2d64849a200e78b816eddde')
        self.assertEqual(self.instructions[0x4da2ee], ('mov', 'eax, 0x8904'))
        self.assertEqual(self.instructions[0x4da2fa], ('call', '0x5942d0'))
        self.assertEqual(self.instructions[0x4da3ea], ('lea', 'ecx, [esp + 0x320]'))
        self.assertEqual(self.instructions[0x4da4da], ('lea', 'ecx, [esp + 0x750]'))
        self.assertEqual(self.instructions[0x4da5ec], ('ret', ''))

    def test_clock_capture_and_207_calls_before_open(self):
        self.assertEqual(self.instructions[0x4da318], ('mov', 'esi, dword ptr [0x5a740c]'))
        self.assertEqual([a for a, ins in self.instructions.items() if ins == ('call', 'esi')], [0x4da31f,0x4da329,0x4da333,0x4da33d,0x4da347,0x4da351,0x4da35b,0x4da374])
        self.assertEqual(self.instructions[0x4da36e], ('mov', 'ebp, 0xc8'))
        self.assertEqual(self.instructions[0x4da37b], ('add', 'edi, 0x1c'))
        self.assertEqual(self.instructions[0x4da37f], ('jne', '0x4da373'))
        self.assertEqual(self.instructions[0x4da392], ('push', '0xa1'))
        self.assertEqual(self.instructions[0x4da3a6], ('call', 'dword ptr [0x5a72b8]'))

    def test_checksum_order_version_payload_count_and_lookup(self):
        expected = {
            0x4da3fb: ('mov', 'edi, dword ptr [esp + 0x63c]'),
            0x4da40b: ('mov', 'word ptr [esp + 0x63c], bx'),
            0x4da497: ('call', '0x4c9190'),
            0x4da4c8: ('cmp', 'di, ax'),
            0x4da4cd: ('cmp', 'dword ptr [esp + 0x638], 0x4d3'),
            0x4da4e1: ('push', '0x81c4'),
            0x4da4fe: ('cmp', 'dword ptr [esp + 0x24], 0x81c4'),
            0x4da51f: ('cmp', 'word ptr [esp + 0x63e], cx'),
            0x4da571: ('mov', 'esi, dword ptr [esp + 0x630]'),
            0x4da581: ('call', '0x4c28f0'),
            0x4da5a6: ('call', '0x4bb790'),
            0x4da5b2: ('mov', 'esi, 5'),
            0x4da5ed: ('or', 'esi, 0xffffffff'),
        }
        for address, instruction in expected.items():
            self.assertEqual(self.instructions[address], instruction, hex(address))

    def test_input_ownership_and_native_exception_unwind(self):
        self.assertEqual(self.instructions[0x4da3b3], ('mov', 'dword ptr [esp + 0x891c], ebx'))
        self.assertEqual(self.instructions[0x4da3ca], ('mov', 'dword ptr [esp + 0x891c], esi'))
        self.assertEqual(self.instructions[0x4da5bb], ('mov', 'dword ptr [esp + 0x891c], 0xffffffff'))
        self.assertEqual(self.instructions[0x4da5c6], ('call', 'dword ptr [0x5a72d0]'))
        self.assertEqual(struct.unpack('<7I', self.pe.get_data(0x1df618, 28)), (0x19930520,5,0x5df638,0,0,0,0))
        self.assertEqual(struct.unpack('<10i', self.pe.get_data(0x1df638, 40)), (-1,0x59b590,0,0x59b59c,1,0x59b5ba,0,0x59b5c6,0,0x59b5d1))


if __name__ == '__main__':
    unittest.main()
