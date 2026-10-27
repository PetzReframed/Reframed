"""Read-only original-byte evidence for Plans 33 goToOpenFullscreenArea, 20 defendToy and 77 scarePet."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original plan evidence")
class NativePlanBatchCEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Plan evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def dword(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def name(self, plan):
        return self.read(self.dword(0x651088 + (plan + 1) * 4), 32).split(b"\0")[0]

    def body(self, start, end):
        return [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(start, end - start), start)]

    def test_descriptors_names_and_bodies(self):
        for plan, name, table, start, end, digest in (
                (33, b"goToOpenFullscreenArea", 0x5BEC58, 0x55BAF0, 0x55BC7B, "0e7e219c5f24c86eb4386820dba2d380e2298bb84fdb9b3cd962278ae57ff4bd"),
                (20, b"defendToy", 0x5BEAE8, 0x557E20, 0x557F0A, "7fb2cded393d6b283b33a3c1dd3b97354188844660b30e56a6368437c03aba60"),
                (77, b"scarePet", 0x5BEF18, 0x566C70, 0x56736C, "a665f8478d94118a52c548d0f7c92c034773042c72b13b3f041c4ac02fd8e49b")):
            self.assertEqual(self.name(plan), name)
            self.assertEqual(self.dword(table + 4), start)
            self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)

    def test_plan33_constants_and_calls(self):
        body = self.body(0x55BAF0, 0x55BC7B)
        for item in (("push", "0x1f9"), ("cmp", "eax, 0x32"), ("cmp", "edx, 0x19"), ("mov", "dword ptr [esi + 0x3d60], 0xffffffc0"), ("mov", "dword ptr [esi + 0x3d64], 0x40")):
            self.assertIn(item, body)
        self.assertEqual([op for name, op in body if name == "call"][-6:], [
            "0x4ba5a0", "dword ptr [edx + 0x720]", "dword ptr [eax + 0x740]", "dword ptr [edx + 0x6b4]", "dword ptr [edx + 0x50]", "dword ptr [eax + 0x58]"])

    def test_plan20_and_plus718(self):
        body = self.body(0x557E20, 0x557F0A)
        self.assertIn(("mov", "ecx, dword ptr [eax + 0x330c]"), body)
        self.assertIn(("call", "dword ptr [edx + 0x718]"), body)
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual(self.dword(table + 0x718), 0x4F57B0)
        helper = self.body(0x4F57B0, 0x4F586A)
        self.assertEqual([op for name, op in helper if name == "call"], [
            "dword ptr [eax + 0x84]", "dword ptr [eax + 4]", "0x4ba5a0", "dword ptr [eax + 0x18c]", "dword ptr [edx + 0x2b0]", "0x4d32f0"])
        self.assertIn(("cmp", "eax, 0x64"), helper)
        self.assertIn(("push", "0x3b"), helper)

    def test_plan77_phase_map(self):
        self.assertEqual(list(self.read(0x5673BC, 0x39)), [
            0, 19, 19, 19, 1, 19, 2, 19, 3, 4, 19, 19, 5, 6, 19, 19, 7, 19, 19, 19, 8, 19, 19, 19, 9, 19, 19, 19, 19, 19,
            19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 10, 19, 11, 19, 12, 19, 19, 13, 14, 19, 15, 19, 16, 19, 17, 19, 18])
        body = self.body(0x566C70, 0x56736C)
        for item in (("push", "0x1d5"), ("push", "0x1be"), ("push", "0x1e"), ("cmp", "dword ptr [eax + 0x78], 0x30"), ("cmp", "ecx, 0x14")):
            self.assertIn(item, body)


if __name__ == "__main__":
    unittest.main()
