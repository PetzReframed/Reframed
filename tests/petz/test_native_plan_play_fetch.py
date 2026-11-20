"""Read-only original-byte evidence for Plan 65 playFetch (table 5bee58)."""

from hashlib import sha256
import os
from pathlib import Path
import re
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original playFetch evidence")
class NativePlanPlayFetchEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("playFetch evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def word(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def body(self):
        return [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(0x563500, 0x564654 - 0x563500), 0x563500)]

    def test_descriptor_name_and_tables(self):
        self.assertEqual(self.word(0x5BEE58 + 4), 0x563500)
        name = self.word(0x651088 + 66 * 4)
        self.assertEqual(self.read(name, 10), b"playFetch\x00")
        self.assertEqual(sha256(self.read(0x563500, 0x564654 - 0x563500)).hexdigest(), "793a46201a2d8642e1ca5d55240a3901507535a07733388c7c466e0980963139")
        self.assertEqual(sha256(self.read(0x564654, 47 * 4)).hexdigest(), "6bb3fce4e9bbf1448c91696e1dff740f94e9110ded6597d729a55e15a88449a0")
        self.assertEqual(sha256(self.read(0x564710, 0x53)).hexdigest(), "e4b2d2a067e688a47da185f5219ca32ab44d683319a573ece5db3c1b52adb261")
        body = self.body()
        self.assertIn(("cmp", "eax, 0x52"), body)
        self.assertIn(("mov", "ebx, dword ptr [0x5a73a8]"), body)

    def test_virtual_slot_set_and_constants(self):
        slots = {int(m.group(1), 16) for name, op in self.body() if name == "call" for m in [re.search(r"\+ 0x([0-9a-f]+)\]$", op)] if m}
        self.assertEqual(slots, {0xC, 0x50, 0x54, 0x58, 0x68, 0x84, 0x18C, 0x26C, 0x314, 0x318, 0x324, 0x32C, 0x330, 0x334, 0x33C, 0x358,
                                 0x36C, 0x378, 0x398, 0x3DC, 0x410, 0x488, 0x540, 0x548, 0x654, 0x678, 0x6B4, 0x6B8, 0x6C0, 0x6D0,
                                 0x6D8, 0x6E0, 0x6E8, 0x6FC, 0x710, 0x720, 0x740, 0x744, 0x748, 0x790, 0x8A8, 0x8B4, 0x8B8, 0x8C4, 0x97C})
        body = self.body()
        self.assertIn(("mov", "eax, 0x25a"), body)
        self.assertIn(("mov", "edx, 0x25a"), body)
        for push in ("0x1df", "0x144", "0x149", "0x5d", "0x4e", "0x50", "0x39", "0x5a", "0x4c", "0x1e"):
            self.assertIn(("push", push), body)
        for compare in ("dword ptr [esp + 0x80], 0x41", "dword ptr [edi + 0x3c], 0xf", "eax, 0xc8", "eax, 0x64", "eax, 0x52"):
            self.assertIn(("cmp", compare), body)

    def test_entry_helpers(self):
        # +378 copies goal +4/+44/+54/+64; +6fc/+710/+6e8 enter states 20/26/32; +334 splits on the cursor; +338 checks the holder.
        for slot, address in ((0x378, 0x4B60A0), (0x6FC, 0x4F5410), (0x710, 0x4F5650), (0x6E8, 0x4F50F0), (0x334, 0x4B5750), (0x338, 0x4B5790)):
            for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
                self.assertEqual(self.word(table + slot), address)
        self.assertEqual(self.read(0x4F5479, 2), bytes([0x6A, 0x14]))
        self.assertEqual(self.read(0x4F5669, 2), bytes([0x6A, 0x1A]))
        self.assertEqual(self.read(0x4F514F, 2), bytes([0x6A, 0x20]))


if __name__ == "__main__":
    unittest.main()
