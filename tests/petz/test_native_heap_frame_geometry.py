import os
import unittest
from hashlib import sha256
from tests.petz.test_native_behavior_registry import Evidence


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'requires original executable')
class HeapFrameGeometryEvidence(unittest.TestCase):
    def test_cold_prefix_calls_and_packed_copy(self):
        evidence = Evidence()
        start, end = 0x4565b8, 0x4566d4
        self.assertEqual(sha256(evidence.read(start, end - start)).hexdigest(),
                         'ba2c3de6898bd5650bb14bdf425d988b7fa1be6f269f030a64b09ab9ef8fb17e')
        instructions = evidence.instructions(start, end - start)
        self.assertEqual([i.op_str for i in instructions if i.mnemonic == 'call'],
                         ['0x451f80', '0x451ef0', '0x451ef0', '0x455920', '0x455520',
                          '0x45ada0', '0x45adf0', '0x450fd0'])
        decoded = {i.address: (i.mnemonic, i.op_str) for i in instructions}
        self.assertEqual(decoded[0x456606], ('mov', 'edx, dword ptr [edi]'))
        self.assertEqual(decoded[0x456680], ('mov', 'esi, dword ptr [esi]'))
        self.assertEqual(decoded[0x4566a0], ('mov', 'edx, dword ptr [eax]'))
        self.assertEqual(decoded[0x4566a4], ('mov', 'edx, dword ptr [eax + 4]'))
        self.assertEqual(decoded[0x4566aa], ('mov', 'ax, word ptr [eax + 8]'))

    def test_raw_offset_and_script_frame_count_bodies(self):
        evidence = Evidence()
        for start, size, digest in [
            (0x4552b0, 622, '73d6766a4c337f658681ca15c8e5f715b1e0bde5988664c73563d868008b3d75'),
            (0x452580, 188, '6aa509a95a8c5c90cb80eafe2b1bc90005cb8db605dad6c8e48365a93f6dce82'),
            (0x480490, 190, '324cb4f01526045155da426da0366731eb4e83c934e526766d55ce2008478c30')]:
            self.assertEqual(sha256(evidence.read(start, size)).hexdigest(), digest)
        for table in [0x5b7e28, 0x5b88c0, 0x5b92d8]:
            self.assertEqual(int.from_bytes(evidence.read(table + 0x98, 4), 'little'), 0x480490)
