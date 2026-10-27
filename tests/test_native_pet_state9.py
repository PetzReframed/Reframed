"""Read-only original-byte evidence for State9 (held by the player or carried by a pet)."""

from hashlib import sha256
import os
from pathlib import Path
import re
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original State9 evidence")
class NativePetState9EvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("State9 evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def dword(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def body(self, address, end):
        return [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(address, end - address), address)]

    def test_descriptor_and_execute_body(self):
        self.assertEqual(self.dword(0x5BE168 + 4), 0x507F90)
        self.assertIn(("mov", "dword ptr [esi], 0x5be168"), self.body(0x507F70, 0x507F88))
        self.assertEqual(sha256(self.read(0x507F90, 0x508E83 - 0x507F90)).hexdigest(), "92c861f7293e13b8faee04697e1dd1c1c5b8283d764d5a92b0d3831d52ca5f12")
        body = self.body(0x507F90, 0x508E83)
        self.assertEqual(body[-1], ("ret", "0xc"))
        self.assertIn(("mov", "ebp, dword ptr [0x5a73a8]"), body)  # rand
        self.assertIn(("call", "dword ptr [0x5b6404]"), body)  # temporary 5b6400 owner link
        self.assertEqual(self.dword(0x5B6404), 0x403300)
        self.assertEqual(struct.unpack("<f", self.read(0x5BE0F0, 4))[0], struct.unpack("<f", struct.pack("<f", 0.8))[0])
        slots = sorted({int(m.group(1), 16) for name, op in body if name == "call" for m in [re.match(r"dword ptr \[e[a-z]x \+ 0x([0-9a-f]+)\]$", op)] if m})
        # Register-indirect slots: Pet virtuals plus manager +2c/+14 and machine +c.
        self.assertEqual(slots, [0xC, 0x14, 0x2C, 0x84, 0x90, 0xB4, 0xBC, 0xD8, 0xE8, 0x18C, 0x220, 0x2E8, 0x310, 0x318, 0x328, 0x358, 0x374, 0x3A0, 0x3AC, 0x3BC, 0x3C4, 0x3C8, 0x3D0, 0x3E4, 0x410, 0x414, 0x47C, 0x4A0, 0x600, 0x75C, 0x820, 0x8B8])
        for constant in ("0x40000010", "0x40000063", "0x256", "0x29a"):
            self.assertTrue(any(constant in op for _, op in body), constant)

    def test_pet_helpers(self):
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual(self.dword(table + 0x3E4), 0x4B78C0)
            self.assertEqual(self.dword(table + 0x75C), 0x5756D0)
        self.assertEqual(sha256(self.read(0x4B78C0, 0x4B7988 - 0x4B78C0)).hexdigest(), "0e4802669016707dc6b646817ff4022e8268fe64c012c5977ec43a6bc9b80958")
        self.assertEqual(sha256(self.read(0x5756D0, 0x16)).hexdigest(), "8f41a72cc49fe68fa3300e280a8f6aa064aeb7861724662a1f2302e42e66c651")
        self.assertIn(("call", "0x4b79f0"), self.body(0x4B78C0, 0x4B78D0))
        self.assertIn(("cmp", "eax, 0x4b"), self.body(0x4B78C0, 0x4B7988))


if __name__ == "__main__":
    unittest.main()
