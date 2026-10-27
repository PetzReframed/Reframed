"""Read-only original-byte evidence for Sprite_Hart drawing (+74 4e8e20)."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original Hart drawing evidence")
class NativeHartDrawingEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Hart drawing evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def slot(self, table, offset):
        return struct.unpack("<I", self.read(table + offset, 4))[0]

    def test_hart_shares_alpo_drawing_slots_except_plus74(self):
        for offset in (0x28, 0x2C, 0x38, 0x50, 0x6C, 0x70, 0x120, 0x1F4, 0x1F8):
            self.assertEqual(self.slot(0x5BB3D8, offset), self.slot(0x5BB078, offset))
        self.assertEqual(self.slot(0x5BB3D8, 0x74), 0x4E8E20)
        self.assertEqual(self.slot(0x5BB078, 0x74), 0x4AC7E0)

    def test_draw_body_helpers_and_strings(self):
        self.assertEqual(sha256(self.read(0x4E8E20, 0x4E9141 - 0x4E8E20)).hexdigest(), "d0319358e0d82fcf1774449ac29fda3aed80bba61c53e27081a7b34877e10d8c")
        for address, size, digest in ((0x439320, 0x29, "2c092a948853db979bfe2cacc30becaa9ff5480f1911cec37c6da778e69b764a"), (0x42AE80, 0x20, "ef850fe747d4988a9c25ce9696cb42512d3d49e3649534ac3881a170065cbe00"), (0x42C510, 0x33, "80ccfdb20087dd68fcedfb0cb0737bd8a8f0692e414d779296c6aa7f41ba9c87")):
            self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)
        self.assertEqual(self.read(0x64AD68, 10), b"%s and %s\x00")
        self.assertEqual(self.read(0x63B758, 3), b"%s\x00")
        body = [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(0x4E8E20, 0x4E9141 - 0x4E8E20), 0x4E8E20)]
        self.assertEqual([op for name, op in body if name == "call"], [
            "0x4ac7e0", "dword ptr [0x5a7324]", "0x4405d0", "dword ptr [eax + 0x28]", "0x4405d0",
            "dword ptr [edx + 0x28]", "0x439320", "0x42ae80", "0x42c510", "dword ptr [edx + 0x28]", "0x440040",
            "dword ptr [0x5a7324]", "0x4405d0", "dword ptr [eax + 0x28]", "0x4405d0", "dword ptr [edx + 0x28]",
            "0x42c510", "dword ptr [edx + 0x28]", "0x440040", "0x435010", "0x435540"])
        for operand in ("dword ptr [esi + 0x3c7c]", "dword ptr [0x64ad1c]"):
            self.assertTrue(any(op.endswith(operand) for _, op in body), operand)
        self.assertIn(("push", "0xf5"), body)
        self.assertIn(("push", "0xfd"), body)
        self.assertIn(("mov", "eax, 0x3c"), body)
        self.assertEqual(body[-1], ("ret", "0x10"))


if __name__ == "__main__":
    unittest.main()
