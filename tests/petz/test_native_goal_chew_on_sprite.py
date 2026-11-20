"""Read-only original-byte evidence for GoalChewOnSprite execute (table 5be31c)."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original GoalChewOnSprite evidence")
class NativeGoalChewOnSpriteEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("GoalChewOnSprite evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def test_execute_body_plans_and_calls(self):
        self.assertEqual(struct.unpack("<I", self.read(0x5BE31C + 4, 4))[0], 0x53AB90)
        self.assertEqual(sha256(self.read(0x53AB90, 0x19C)).hexdigest(), "d727c58c5c74938e4560cbc9748f50a9ffd26bcfdf6d0a0f0157161c2ddbe352")
        body = [(i.mnemonic, i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32).disasm(self.read(0x53AB90, 0x19C), 0x53AB90)]
        self.assertEqual([op for name, op in body if name == "call"], [
            "0x59430c", "dword ptr [edx + 0x358]", "dword ptr [edx + 0x364]", "dword ptr [eax + 0xc]", "dword ptr [edx + 0x14]",
            "dword ptr [eax + 0xc]", "dword ptr [edx + 0x14]", "dword ptr [eax + 0x3a0]", "dword ptr [edx + 0x35c]",
            "dword ptr [edx + 0x358]", "dword ptr [edx + 0x39c]", "dword ptr [edx + 0x330]", "0x4783f0"])
        for store in ("dword ptr [esi + 0x44], 0x10", "dword ptr [esi + 0x44], 0x60", "eax, 0x53", "eax, 0x40", "dword ptr [esi + 0x3c], 1", "dword ptr [esi + 0x3c], 2"):
            self.assertIn(("mov", store), body)
        self.assertIn(("push", "0x29a"), body)
        self.assertIn(("cmp", "eax, 3"), body)
        self.assertEqual([i for i in body if i[0] == "ret"], [("ret", "8")] * 7)
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual(struct.unpack("<I", self.read(table + 0x39C, 4))[0], 0x4FA790)
        self.assertEqual(self.read(0x4FA790, 3), bytes([0xB0, 0x01, 0xC3]))


if __name__ == "__main__":
    unittest.main()
