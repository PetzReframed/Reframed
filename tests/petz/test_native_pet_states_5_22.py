"""Read-only original-byte evidence for pet States 5 (5bf160) and 22 (5bdf6c)."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original State 5/22 evidence")
class NativePetStates522EvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("State evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def calls(self, start, end):
        return [i.op_str for i in self.disassembler.disasm(self.read(start, end - start), start) if i.mnemonic == "call"]

    def test_descriptors_and_registration_neighbours(self):
        execute = {table: struct.unpack("<I", self.read(table + 4, 4))[0] for table in (0x5BF180, 0x5BF170, 0x5BF160, 0x5BF150, 0x5BDF6C)}
        self.assertEqual(execute, {0x5BF180: 0x524B80, 0x5BF170: 0x524F70, 0x5BF160: 0x527150, 0x5BF150: 0x5277F0, 0x5BDF6C: 0x4FC4D0})
        constructor = [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(0x4FC430, 0x18), 0x4FC430)]
        self.assertIn(("push", "0x16"), constructor)
        self.assertIn(("mov", "dword ptr [esi], 0x5bdf6c"), constructor)

    def test_state5_body(self):
        self.assertEqual(sha256(self.read(0x527150, 0x527761 - 0x527150)).hexdigest(), "4c95599afd0ada70557d19dde66f98bd479b368fb6fea15e765128a536447fb3")
        calls = self.calls(0x527150, 0x527761)
        self.assertEqual(calls[:12], ["0x59430c", "dword ptr [edx + 0xe8]", "dword ptr [ebp + 0xf8]", "dword ptr [edx + 0xe8]",
                                      "dword ptr [ebp + 0xf8]", "dword ptr [edx + 0xe8]", "dword ptr [ebp + 0xf8]",
                                      "dword ptr [edx + 0x37c]", "0x490760", "dword ptr [edx + 0x37c]", "0x490760", "dword ptr [edx + 0x374]"])
        self.assertIn("0x469b20", calls)
        self.assertEqual(calls.count("dword ptr [0x5a73a8]"), 4)

    def test_state22_body(self):
        self.assertEqual(sha256(self.read(0x4FC4D0, 0x4FC71D - 0x4FC4D0)).hexdigest(), "01075bbbfead50be48d8b9c7591fd06bcbcc8c58bfb59588e5c5c70cf35a32e3")
        self.assertEqual(self.calls(0x4FC4D0, 0x4FC71D), [
            "0x59430c", "dword ptr [edx + 0xe8]", "dword ptr [ebx + 0xf8]", "dword ptr [eax + 0x350]", "dword ptr [edx + 0x354]",
            "dword ptr [eax + 0x354]", "dword ptr [edi + 0xe8]", "dword ptr [edi + 0x90]", "dword ptr [edx + 0x8b8]",
            "dword ptr [edx + 0xe8]", "dword ptr [ebx + 0xf8]", "dword ptr [edx + 0x3d8]", "dword ptr [edx + 0x5c]",
            "dword ptr [eax + 0x4a0]", "0x47e620", "dword ptr [edi + 0xe8]", "dword ptr [edi + 0xf8]",
            "dword ptr [eax + 0x328]", "dword ptr [edx + 0x2c]", "dword ptr [edx + 0x5c]", "dword ptr [eax + 0x5c]"])


if __name__ == "__main__":
    unittest.main()
