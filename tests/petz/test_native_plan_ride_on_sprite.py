"""Read-only original-byte evidence for Plan 72 rideOnSprite and Pet+6f4."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original rideOnSprite evidence")
class NativePlanRideOnSpriteEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("rideOnSprite evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def dword(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def calls(self, start, end):
        return [i.op_str for i in self.disassembler.disasm(self.read(start, end - start), start) if i.mnemonic == "call"]

    def test_descriptor_name_and_body(self):
        self.assertEqual(self.dword(0x5BEEC8 + 4), 0x565880)
        self.assertEqual(self.read(self.dword(0x651088 + 73 * 4), 13), b"rideOnSprite\x00")
        self.assertEqual(sha256(self.read(0x565880, 0x565A67 - 0x565880)).hexdigest(), "ecadda36ecd1296a8e0a378386a08c1e70f3fcf1901336569c4b6996c9ddb53f")
        self.assertEqual([self.dword(0x565A68 + i * 4) for i in range(9)], [
            0x5658CB, 0x565972, 0x5659F5, 0x5658F7, 0x5659B7, 0x5658F7, 0x5658F7, 0x5659D1, 0x565A1A])
        body = [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(0x565880, 0x1E7), 0x565880)]
        self.assertIn(("mov", "dword ptr [esi + 0x3d84], 3"), body)
        self.assertIn(("cmp", "dword ptr [esi + 0x3d8c], -1"), body)
        self.assertEqual(self.calls(0x565880, 0x565A67), [
            "0x59430c", "dword ptr [edx + 0x740]", "dword ptr [eax + 0x6b8]", "dword ptr [edx + 0x358]",
            "dword ptr [edx + 0x33c]", "dword ptr [edx + 0x50]", "dword ptr [edx + 0x68]", "dword ptr [edx + 0x324]",
            "dword ptr [eax + 0x58]", "dword ptr [eax + 0x6f4]", "dword ptr [0x5a73a8]", "dword ptr [edx + 0x58]",
            "dword ptr [eax + 0x68]", "dword ptr [edx + 0xc]", "0x4eace0", "dword ptr [ebp + 0x8a8]",
            "dword ptr [eax + 0x54]", "dword ptr [eax + 0x58]"])

    def test_plus6f4_stands_retargets_and_enters_state28(self):
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual(self.dword(table + 0x6F4), 0x4F5240)
        self.assertEqual(sha256(self.read(0x4F5240, 0x69)).hexdigest(), "5eae8d57af9da22f0ea1438220ab56fc944a63a0d755ebad419c1f3dbf5b6cba")
        body = [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(0x4F5240, 0x69), 0x4F5240)]
        self.assertEqual([op for name, op in body if name == "call"], ["dword ptr [eax + 0x84]", "dword ptr [edx + 4]", "0x4d32f0"])
        self.assertIn(("push", "0x1c"), body)


if __name__ == "__main__":
    unittest.main()
