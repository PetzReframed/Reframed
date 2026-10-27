"""Read-only original-byte evidence for Plan55 mountSprite and its Pet entries."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original Plan55 evidence")
class NativePlanBatchGEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Plan55 evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def dword(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def body(self, address, end):
        return [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(address, end - address), address)]

    def test_descriptor_name_and_body(self):
        self.assertEqual(self.dword(0x5BEDB8 + 4), 0x560AF0)
        constructor = self.body(0x560AB0, 0x560AD0)
        self.assertEqual(constructor[0], ("mov", "eax, dword ptr [0x651168]"))
        self.assertIn(("mov", "dword ptr [esi], 0x5bedb8"), constructor)
        self.assertTrue(self.read(self.dword(0x651168), 12).startswith(b"mountSprite\x00"))
        self.assertEqual(sha256(self.read(0x560AF0, 0x5613D8 - 0x560AF0)).hexdigest(),
                         "f277fca50250049e591571a640cb924598434ad292f8b6aeea94e631aa19f66b")
        self.assertEqual(list(self.read(0x56142C, 49)), [
            0, 1, 20, 20, 2, 3, 4, 20, 5, 20, 6, 7, 8, 20, 20, 9, 10, 20, 20, 20, 11, 20, 20, 20, 12,
            20, 20, 13, 14, 20, 20, 20, 15, 20, 20, 20, 20, 20, 20, 20, 16, 17, 18, 20, 19, 20, 20, 20, 15])
        self.assertEqual(self.dword(0x5613D8 + 20 * 4), 0x560C38)

    def test_actions_and_handoffs(self):
        body = self.body(0x560AF0, 0x5613D8)
        for push in ("0x178", "0x175", "0x37", "0x19", "0x14", "0x28", "0x2c", "0x30"):
            self.assertIn(("push", push), body)
        for constant in ("edx, 0x177", "edx, 0x176"):
            self.assertIn(("mov", constant), body)
        self.assertIn(("call", "dword ptr [edx + 0x63c]"), body)
        self.assertIn(("mov", "dword ptr [esp + 0x10], 0x5b63b4"), body)

    def test_pet_state_entries(self):
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual(self.dword(table + 0x650), 0x4F3C30)
            self.assertEqual(self.dword(table + 0x6C8), 0x4F4B20)
        self.assertEqual(sha256(self.read(0x4F3C30, 0x77)).hexdigest(),
                         "3be7686b8b61062fd2d49d63bf0fe5f6cbe0a5ce03fa0b451914e25445041400")
        self.assertEqual(sha256(self.read(0x4F4B20, 0x6D)).hexdigest(),
                         "21351580fdf4d27b95e83804e7d349939d65a3855f54bea1d09ea36f8c3ee6db")
        self.assertIn(("push", "0x15"), self.body(0x4F3C30, 0x4F3CA7))
        self.assertIn(("push", "0x45"), self.body(0x4F4B20, 0x4F4B8D))


if __name__ == "__main__":
    unittest.main()
