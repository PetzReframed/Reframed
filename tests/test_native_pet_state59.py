"""Read-only original-byte evidence for State59 tug (descriptor 5bf784) and Pet +61c/+624."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original State59 evidence")
class NativePetState59EvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("State59 evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def body(self, start, end):
        return [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(start, end - start), start)]

    def word(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def test_descriptor_bodies_and_rate_constant(self):
        self.assertEqual(self.word(0x5BF784 + 4), 0x57BB40)
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual((self.word(table + 0x61C), self.word(table + 0x620), self.word(table + 0x624)), (0x57CFC0, 0x57CF70, 0x57D030))
        self.assertEqual(sha256(self.read(0x57BB40, 0x57C3A0 - 0x57BB40)).hexdigest(), "3cc2332ff615a0b2547dce534bb2718ba2a7848bfc9d068d70b22d2cc672bb33")
        self.assertEqual(sha256(self.read(0x57CFC0, 0x57D02B - 0x57CFC0)).hexdigest(), "fb82738aac75d9416d362f249db3c20bdec993ad25dd6338413cdc4032933227")
        self.assertEqual(sha256(self.read(0x57D030, 0x57D23D - 0x57D030)).hexdigest(), "ab695ae6a53ebc0b37f89bdab7cda3caeb5eb57952927486dc974076ba707197")
        self.assertAlmostEqual(struct.unpack("<f", self.read(0x5BF768, 4))[0], 0.3, places=6)

    def test_state59_branch_constants(self):
        body = self.body(0x57BB40, 0x57C3A0)
        for compare in ("eax, 0x40", "eax, 0x38", "eax, 0x3c", "eax, 0x3a", "edi, 0x7fff", "ebp, 0xa",
                        "dword ptr [esi + 0x4b30], 0xd2", "eax, 0x5a", "ebp, 0x1e", "ebp, 0x14", "eax, 0x3c"):
            self.assertIn(("cmp", compare), body)
        for push in ("0xd8", "0x61", "0x26", "0x29a", "0x258", "0x4b", "0x14", "0x19", "0x1e"):
            self.assertIn(("push", push), body)
        self.assertIn(("mov", "dword ptr [esi + 0x4b30], 0xcb"), body)
        self.assertEqual([op for name, op in body if name == "call" and op in ("0x52e620", "0x52e6c0")], ["0x52e620", "0x52e620", "0x52e6c0"])

    def test_handover_relies_on_e8_cleaning_one_argument(self):
        body = self.body(0x57CFC0, 0x57D02B)
        self.assertEqual([op for name, op in body if name == "call"], [
            "dword ptr [eax + 0x3a0]", "dword ptr [edi + 0xe8]", "dword ptr [edi + 0x394]",
            "dword ptr [edx + 0x820]", "dword ptr [eax + 0x8b8]", "0x4d32f0"])
        returns = {}
        for slot in (0xE8, 0x374, 0x37C, 0x8D8):
            address = self.word(0x5B88C0 + slot)
            returns[slot] = next(i.op_str for i in self.disassembler.disasm(self.read(address, 0x400), address) if i.mnemonic == "ret")
        self.assertEqual(returns, {0xE8: "4", 0x374: "4", 0x37C: "8", 0x8D8: "4"})


if __name__ == "__main__":
    unittest.main()
