"""Read-only original-byte evidence for Plan13 catNap (table 5beb58)."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original catNap plan evidence")
class NativePlanCatNapEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("catNap plan evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def dword(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def test_descriptor_body_and_phase_tables(self):
        self.assertEqual(self.dword(0x5BEB58 + 4), 0x555C40)
        self.assertEqual(sha256(self.read(0x555C40, 0x4E8)).hexdigest(), "4ed01b1f74b4b58cd1eab22c957ea6cb82f276bb85bea74831e9623842ae6df3")
        targets = [self.dword(0x556128 + 4 * index) for index in range(14)]
        self.assertEqual(targets, [0x555CC8, 0x555D02, 0x555D54, 0x555DC3, 0x555E17, 0x555E2B, 0x555F55,
                                   0x555F3B, 0x555F9C, 0x555FD1, 0x555F2B, 0x556029, 0x55603F, 0x555E48])
        phases = {phase: index for phase, index in enumerate(self.read(0x556160, 0x27)) if index != 13}
        self.assertEqual(phases, {0: 0, 1: 1, 4: 2, 5: 3, 7: 4, 8: 5, 9: 6, 12: 7, 13: 6, 16: 8, 20: 9, 22: 10, 36: 11, 38: 12})

    def test_virtual_call_order_and_actions(self):
        body = [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(0x555C40, 0x4E8), 0x555C40)]
        self.assertEqual(body[-2:], [("ret", "8"), ("nop", "")])
        self.assertEqual([op for name, op in body if name == "call"], [
            "0x59430c", "dword ptr [edx + 0x68]", "dword ptr [edx + 0x740]", "dword ptr [0x5a73a8]",
            "dword ptr [edx + 0x6b8]", "0x4eace0", "0x4032e0", "dword ptr [eax + 4]", "0x481e80",
            "dword ptr [eax + 0x744]", "0x469b20", "dword ptr [edx + 0xe8]", "dword ptr [eax + 0x374]",
            "dword ptr [edx + 0x654]", "0x4eace0", "0x4032e0", "dword ptr [eax + 4]", "dword ptr [edx + 0x68]",
            "dword ptr [eax + 0x68]", "dword ptr [edx + 0x6e0]", "0x4eace0", "dword ptr [0x5b57f0]",
            "dword ptr [edx + 0x358]", "dword ptr [eax + 0x58]", "dword ptr [edx + 0x33c]",
            "dword ptr [eax + 0x340]", "dword ptr [edx + 0x68]", "dword ptr [eax + 0xc]", "0x4eace0",
            "dword ptr [ebp + 0x8a8]", "dword ptr [edx + 0x54]", "0x4032e0", "dword ptr [eax + 0x84]",
            "dword ptr [edx + 0xbc]", "dword ptr [edx + 0xc]", "0x4eace0", "dword ptr [ebp + 0x8a8]",
            "dword ptr [eax + 0x54]", "0x4eace0", "dword ptr [edx + 4]", "dword ptr [edx + 0x68]",
            "dword ptr [eax + 0x50]", "dword ptr [edx + 0x58]"])
        for push in ("0x1b9", "0x1c6", "0x1fe", "0x1b", "0x64", "0x14", "8"):
            self.assertIn(("push", push), body)
        for compare in ("eax, 0x26", "dword ptr [edi + 0x40], 8", "dword ptr [edi + 0x3c], 0x14", "eax, 8"):
            self.assertIn(("cmp", compare), body)
        self.assertIn(("mov", "dword ptr [esp + 0x10], 0x5b57ec"), body)
        self.assertIn(("mov", "dword ptr [esp + 0x10], 0x5a76ac"), body)
        self.assertIn(("mov", "dword ptr [esi + 0x3b8c], 0xffffffff"), body)


if __name__ == "__main__":
    unittest.main()
