"""Read-only original-byte evidence for Goal12 CatNap execute (descriptor 5be358)."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original CatNap evidence")
class NativeGoalCatnapEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("CatNap evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def dword(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def test_descriptor_binds_execute_and_filter(self):
        self.assertEqual([self.dword(0x5BE358 + 4 * i) for i in range(4)], [0x50E780, 0x538CF0, 0x50E720, 0x5389A0])
        self.assertEqual(self.read(0x4DB2B0, 6), bytes.fromhex("b81e000000c3"))  # constant 30
        self.assertEqual(self.read(0x519180, 3), bytes.fromhex("c20800"))  # RET 8

    def test_execute_body_tables_and_virtual_order(self):
        self.assertEqual(sha256(self.read(0x538CF0, 0x10A4)).hexdigest(), "91bc63b80063681aaaa396010e8e2ab75cd1ffd3a8baafaf0f664b3f922eebcb")
        self.assertEqual([self.dword(0x539D94 + 4 * k) for k in range(17)], [
            0x538D89, 0x538DAE, 0x538DA5, 0x538D89, 0x538DB3, 0x538D8E, 0x538DA5, 0x538DAE,
            0x539CB5, 0x539CE7, 0x539CEF, 0x539CF5, 0x539D30, 0x539D0F, 0x539D47, 0x539CF8, 0x539D30])
        body = [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(0x538CF0, 0x10A4), 0x538CF0)]
        virtual = [op.split("+ ")[1].rstrip("]") for name, op in body if name == "call" and op.startswith("dword ptr [e") and "+ 0x" in op]
        self.assertEqual(virtual, ["0xc", "0xc", "0xc", "0x14", "0x340", "0x270", "0x3a0", "0xc", "0x8e0", "0x4b0", "0x350",
                                   "0x8e0", "0x4b0", "0x8e0", "0x8e0", "0x33c", "0x350", "0x8e0", "0x8e0", "0x8e0",
                                   "0x350", "0x8e0", "0x3a0"])
        appends = [op for name, op in body if name == "push"]
        for triple in (["2", "ebx", "2"], ["7", "ebx", "2"], ["0x12", "ebx", "2"]):
            self.assertTrue(any(appends[i:i + 3] == triple for i in range(len(appends))), triple)
        for compare in ("edx, 0x5a", "edx, 0x2d", "edx, 0xa"):
            self.assertIn(("cmp", compare), body)
        for store in ("dword ptr [edi + 0x44], 0x28", "dword ptr [edi + 0x44], 0x40", "dword ptr [edi + 0x44], 0x60",
                      "dword ptr [edi + 0x44], 0xd", "dword ptr [edi + 0x44], 0x35", "dword ptr [edi + 0x68], 0x1c7",
                      "dword ptr [edi + 0x6c], 0x1bb", "dword ptr [edi + 0x68], 0x24"):
            self.assertIn(("mov", store), body)
        self.assertEqual(body[-1], ("ret", "8"))


if __name__ == "__main__":
    unittest.main()
