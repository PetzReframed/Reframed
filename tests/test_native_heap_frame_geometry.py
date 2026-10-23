import os
import unittest
from hashlib import sha256
from tests.test_native_behavior_registry import Evidence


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
