"""Read-only original-byte evidence for plan batch D (Plan62 nurse and Pet+674)."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original plan batch D evidence")
class NativePlanBatchDEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Plan batch D evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def dword(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def body(self, start, end):
        return [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(start, end - start), start)]

    def test_nurse_descriptor_name_and_body(self):
        self.assertEqual(self.dword(0x5BEE28 + 4), 0x561E20)
        self.assertEqual(self.read(self.dword(0x651088 + 63 * 4), 6), b"nurse\x00")
        self.assertEqual(sha256(self.read(0x561E20, 0x5626A8 - 0x561E20)).hexdigest(), "26ba97b8adba20c5ab1d19a720f44b19dbd234b390b0e4604101a7b067c60095")
        self.assertEqual(list(self.read(0x562700, 0x31)), [0, 1, 21, 21, 2, 21, 21, 21, 3, 21, 21, 21, 4, 21, 21, 21, 5, 21, 21, 21, 6, 7, 8, 21, 9, 21, 21, 10, 11, 21, 21, 21, 12, 13, 14, 21, 15, 21, 21, 21, 16, 17, 21, 21, 18, 19, 20, 21, 10])
        self.assertEqual([self.dword(0x5626A8 + i * 4) for i in (0, 10, 21)], [0x561F6C, 0x56265B, 0x562131])
        body = self.body(0x561E20, 0x5626A8)
        for push in ("0x42", "0x1b2", "0x1b4", "0x1b3", "0x167", "0x1ae", "0x1ab", "0x29a"):
            self.assertIn(("push", push), body)
        for action in ("0x1b8", "0x1b7", "0x1b6", "0x1b5"):
            self.assertIn(("mov", "ebp, " + action), body)
        for jump in ("0x20", "0x1b", "0xc", "0x18", "0x14", "0x24", "0x33", "0x28"):
            self.assertIn(("push", jump), body)
        self.assertIn(("call", "0x51a460"), body)
        self.assertIn(("call", "dword ptr [edx + 0x10]"), body)
        self.assertIn(("call", "0x490bc0"), body)

    def test_plus674_retargets_two_references_and_enters_state5(self):
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual(self.dword(table + 0x674), 0x4F4060)
        self.assertEqual(sha256(self.read(0x4F4060, 0xB6)).hexdigest(), "2e1eb8d20cca30ee48ef67943f5384b4e3daa783fd1613b5d2c2447050fc752d")
        body = self.body(0x4F4060, 0x4F4116)
        self.assertIn(("lea", "ecx, [edi + 0x3dc8]"), body)
        self.assertIn(("lea", "ecx, [edi + 0x4b20]"), body)
        self.assertEqual([op for name, op in body if name == "call"], ["dword ptr [eax + 4]", "dword ptr [eax + 4]", "dword ptr [eax + 0x84]", "0x4d32f0"])
        self.assertEqual(body[-1], ("ret", "4"))

    def test_carry_pet_descriptor_name_and_body(self):
        self.assertEqual(self.dword(0x5BEB88 + 4), 0x554F80)
        self.assertEqual(self.read(self.dword(0x651088 + 11 * 4), 9), b"carryPet\x00")
        self.assertEqual(sha256(self.read(0x554F80, 0x5557F0 - 0x554F80)).hexdigest(), "18365a3767e02bbe0528d39bd578603b92fd775891f710b984e3ee279846ef90")
        self.assertEqual(list(self.read(0x55583C, 0x25)), [0, 1, 2, 18, 3, 4, 5, 18, 6, 18, 18, 7, 8, 18, 9, 10, 11, 12, 18, 18, 13, 18, 18, 18, 14, 18, 18, 18, 15, 18, 18, 18, 16, 18, 18, 18, 17])
        body = self.body(0x554F80, 0x5557F0)
        for call in ("0x4b79f0", "0x490a00", "0x490bc0", "dword ptr [edx + 0x6b4]", "dword ptr [edx + 0x660]", "dword ptr [eax + 0x4e8]", "dword ptr [edx + 0x678]"):
            self.assertIn(("call", call), body)
        for push in ("0x12c", "0x64", "0x32", "-0x32", "-0x64", "0x4c", "0x5c", "0x4e", "0x15", "0x17"):
            self.assertTrue(("push", push) in body or ("cmp", "edx, " + push) in body or any(op.endswith(", " + push) for _, op in body), push)
        self.assertIn(("mov", "dword ptr [esi + 0x3d84], 9"), body)

    def test_plus660_retargets_4b10_and_enters_state22(self):
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual(self.dword(table + 0x660), 0x4F3E60)
        self.assertEqual(sha256(self.read(0x4F3E60, 0x6D)).hexdigest(), "ab9059c98a41dc45e636e2e6dd4dcb155caf68d6710af37068b6189f3ad54b49")
        body = self.body(0x4F3E60, 0x4F3ECD)
        self.assertIn(("lea", "ecx, [esi + 0x4b10]"), body)
        self.assertIn(("push", "0x16"), body)
        self.assertEqual([op for name, op in body if name == "call"], ["dword ptr [edx + 4]", "dword ptr [edx + 0x84]", "0x4d32f0"])

if __name__ == "__main__":
    unittest.main()
