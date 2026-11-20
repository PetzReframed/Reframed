"""Read-only original-byte evidence for State 69 (descriptor 5bdebc) and pet state id mapping."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original State 69 evidence")
class NativePetState69EvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("State 69 evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def body(self, address, end):
        return [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(address, end - address), address)]

    def test_state69_descriptor_constructor_and_body(self):
        self.assertEqual(struct.unpack("<I", self.read(0x5BDEBC + 4, 4))[0], 0x4FA960)
        constructor = self.body(0x4FA8B0, 0x4FA8D6)
        self.assertIn(("push", "0x45"), constructor)
        self.assertIn(("mov", "dword ptr [esi], 0x5bdebc"), constructor)
        self.assertEqual(sha256(self.read(0x4FA960, 0x4FAB2E - 0x4FA960)).hexdigest(), "37560ccba88624be3bd467d76a332042a54049cf79f09686712d0465464b11ac")
        body = self.body(0x4FA960, 0x4FAB2E)
        self.assertEqual([op for name, op in body if name == "call"], [
            "0x59430c", "dword ptr [edx + 0x8b8]", "dword ptr [eax + 0x3a0]", "dword ptr [edx + 0x600]",
            "dword ptr [eax + 0x4a0]", "dword ptr [edx + 0x18c]", "dword ptr [edi + 0xe8]", "dword ptr [edi + 0x394]",
            "dword ptr [edx + 0x318]", "dword ptr [eax + 0x318]", "dword ptr [eax + 0x3d8]", "dword ptr [eax + 0x84]",
            "dword ptr [edx + 0x5c]", "0x47e620", "dword ptr [eax + 0x3a0]", "dword ptr [edx + 0x5c]"])
        for push in ("0x174", "0x29a", "0x14", "0xf", "4", "3"):
            self.assertIn(("push", push), body)
        self.assertIn(("and", "al, 0xd2"), body)
        self.assertIn(("add", "eax, 0x31"), body)

    def test_inline_state_registrations_store_25000_plus_id(self):
        for table, word in ((0x5BF140, 0x61AF), (0x5BF130, 0x61B0), (0x5BF120, 0x61B4)):
            stores = self.body({0x5BF140: 0x5278E0, 0x5BF130: 0x527A70, 0x5BF120: 0x527C50}[table], {0x5BF140: 0x527905, 0x5BF130: 0x527A95, 0x5BF120: 0x527C75}[table])
            self.assertIn(("mov", f"word ptr [eax + 0x10], {hex(word)}"), stores)
            self.assertIn(("mov", f"dword ptr [eax], {hex(table)}"), stores)


if __name__ == "__main__":
    unittest.main()
