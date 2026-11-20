"""Read-only original-byte evidence for GoalSnubSprite execute (table 5be8f8)."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original GoalSnubSprite evidence")
class NativeGoalSnubSpriteEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("GoalSnubSprite evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def test_execute_publishes_plan86_and_both_references(self):
        self.assertEqual(struct.unpack("<I", self.read(0x5BE8F8 + 4, 4))[0], 0x54CA50)
        self.assertEqual(sha256(self.read(0x54CA50, 0xDB)).hexdigest(), "691d21cbde072b4ce173d1da5bd603dc3cd953dfcde69433af7d376851c8f4ce")
        body = [(i.mnemonic, i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32).disasm(self.read(0x54CA50, 0xDB), 0x54CA50)]
        self.assertIn(("mov", "dword ptr [edi + 0x44], 0x56"), body)
        self.assertIn(("mov", "byte ptr [edi + 0x138], cl"), body)
        self.assertIn(("mov", "dword ptr [edi + 0x34], 5"), body)
        self.assertEqual([op for name, op in body if name == "call"], ["0x4eace0", "dword ptr [eax + 4]", "dword ptr [eax + 4]"])
        self.assertEqual([op for name, op in body if name == "lea"][:2], ["ecx, [edi + 0x48]", "edx, [edx + esi + 0x130]"])


if __name__ == "__main__":
    unittest.main()
