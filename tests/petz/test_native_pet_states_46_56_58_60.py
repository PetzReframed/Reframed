"""Read-only original-byte evidence for States 46 (wall drop) and 56/58/60 (after tug)."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile

BODIES = {
    0x5BF2F4: (0x5220C0, 0x5223F1, "01e6550a0133f3131095dcda63b2599507674dafc6151367530a4967d835a0b0"),
    0x5BF7A4: (0x57C5A0, 0x57C64E, "a94a31bc86737665823cde9bf9a33b822f01dd4e7243d9619fa361f8d9659f78"),
    0x5BF774: (0x57B700, 0x57BA98, "39038b759359722fda6e36ce804a665ec34b2b78fa2c7b669da9fdd7a5921e92"),
    0x5BF794: (0x57C440, 0x57C4FC, "a2652e80e9a80fd3bd918697202ce489dcdc5f0045996a373ee33cb6c4d1ea42"),
}


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original state evidence")
class NativePetStates465658_60EvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("State evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def body(self, start, end):
        return [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(start, end - start), start)]

    def test_descriptors_and_bodies(self):
        for table, (start, end, digest) in BODIES.items():
            self.assertEqual(struct.unpack("<I", self.read(table + 4, 4))[0], start)
            self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)

    def test_small_tug_end_bodies_call_order(self):
        calls = lambda start, end: [op for name, op in self.body(start, end) if name == "call"]
        self.assertEqual(calls(0x57C5A0, 0x57C64E), [
            "0x59430c", "dword ptr [edx + 0x84]", "dword ptr [eax + 0xbc]", "dword ptr [edx + 0x8b8]",
            "dword ptr [eax + 0xc]", "dword ptr [edx + 0x620]", "dword ptr [eax + 0x4a0]", "0x4d32f0", "dword ptr [edx + 0x4a4]"])
        self.assertEqual(calls(0x57C440, 0x57C4FC), [
            "0x59430c", "dword ptr [edx + 0x84]", "dword ptr [eax + 0xbc]", "dword ptr [edx + 0xb4]", "0x48c930",
            "dword ptr [eax + 0x8b8]", "dword ptr [edx + 0x620]", "dword ptr [eax + 0x4a0]", "dword ptr [edx + 0x620]"])
        self.assertIn(("push", "0x22"), self.body(0x57C5A0, 0x57C64E))

    def test_helpers_and_constants(self):
        machine = struct.unpack("<I", self.read(0x5AB4B4 + 0xC, 4))[0]
        self.assertEqual(self.body(machine, machine + 4), [("mov", "eax, dword ptr [ecx + 8]"), ("ret", "")])
        current = struct.unpack("<I", self.read(0x5AB4B4 + 8, 4))[0]
        self.assertEqual(self.body(current, current + 4), [("mov", "eax, dword ptr [ecx + 4]"), ("ret", "")])
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual(struct.unpack("<I", self.read(table + 0x4A4, 4))[0], 0x4F7920)
        self.assertEqual(struct.unpack("<d", self.read(0x5AE378, 8))[0], 1.5)
        state58 = self.body(0x57B700, 0x57BA98)
        for compare in ("eax, 0x3a", "eax, 0x3b", "edi, 0xdb", "edi, 0xdc"):
            self.assertIn(("cmp", compare), state58)
        self.assertIn(("push", "0x29a"), state58)
        self.assertEqual(self.body(0x48C930, 0x48C93D)[0], ("mov", "ecx, dword ptr [ecx + 0x28]"))


if __name__ == "__main__":
    unittest.main()
