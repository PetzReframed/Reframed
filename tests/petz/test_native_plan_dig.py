"""Read-only original-byte evidence for Plan 21 dig, Pet+3f0 and Pet+370."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original dig evidence")
class NativePlanDigEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Dig evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def word(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def test_descriptor_name_and_body(self):
        self.assertEqual(self.word(0x5BEAD8 + 4), 0x557F50)
        self.assertEqual(self.read(self.word(0x651088 + 22 * 4), 4), b"dig\x00")
        self.assertEqual(sha256(self.read(0x557F50, 0x558954 - 0x557F50)).hexdigest(), "0d8e929be791991fe6fb79324c90ccb0c5396706303bbc6603a899fa838fc2e3")
        targets = [self.word(0x558954 + i * 4) for i in range(19)]
        self.assertEqual(targets[2], 0x55802F)
        self.assertEqual(targets[18], 0x55842E)
        phases = {0: 0, 1: 1, 2: 2, 4: 3, 6: 4, 8: 5, 11: 6, 12: 7, 14: 8, 16: 9, 18: 10, 20: 11, 21: 12, 22: 2, 24: 13, 28: 14, 32: 15, 34: 16, 36: 17}
        byte_map = self.read(0x5589A0, 37)
        for phase in range(37):
            self.assertEqual(byte_map[phase], phases.get(phase, 18), phase)

    def test_actions_and_constants(self):
        body = [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(0x557F50, 0x558954 - 0x557F50), 0x557F50)]
        for push in ("0x112", "0x113", "0x114", "0x115", "0x29a", "0x19", "0x1a", "0x1c", "0x18", "0x20"):
            self.assertIn(("push", push), body)
        for store in ("dword ptr [esi + 0x3d60], 0xffffffa0", "dword ptr [esi + 0x3d64], 0x60", "dword ptr [esi + 0x3c70], 5", "dword ptr [edi + 0x4c], 0x14"):
            self.assertIn(("mov", store), body)

    def test_pet_dig_helpers(self):
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual(self.word(table + 0x3F0), 0x4B7F00)
            self.assertEqual(self.word(table + 0x370), 0x4B5FD0)
        self.assertEqual(sha256(self.read(0x4B7F00, 0x4B8103 - 0x4B7F00)).hexdigest(), "7b6e3adc0e59ba468ff67ee09f7961873fdeb0596b86869213d684970718add6")
        self.assertEqual(sha256(self.read(0x4B5FD0, 0x4B603F - 0x4B5FD0)).hexdigest(), "9df1a1e6c6372f374267f847f669e959fa5903e59551de629825f445e385ae14")
        self.assertEqual(self.read(0x4A5B50, 5), bytes([0x33, 0xC0, 0xC2, 0x04, 0x00]))
        for table in (0x5B590C, 0x5B7C54):
            self.assertEqual(self.word(table + 0x100), 0x4A5B50)


if __name__ == "__main__":
    unittest.main()
