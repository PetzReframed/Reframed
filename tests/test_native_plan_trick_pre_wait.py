"""Read-only original-byte evidence for Plan 103 trickPreWait and its Pet helpers."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original trickPreWait evidence")
class NativePlanTrickPreWaitEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("trickPreWait evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def word(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def test_descriptor_name_and_body(self):
        self.assertEqual(self.word(0x5BF0F0 + 4), 0x56F330)
        self.assertEqual(self.read(self.word(0x651088 + 104 * 4) - 0x400000 + 0x400000, 12), b"trickPreWait")
        self.assertEqual(sha256(self.read(0x56F330, 0x56F858 - 0x56F330)).hexdigest(), "98f26928427ec18873d18e8bc40ac4fce53d417ce25431c8fba97dfb08553625")
        self.assertEqual([self.word(0x56F858 + i * 4) for i in range(13)], [
            0x56F3C1, 0x56F4A5, 0x56F4E6, 0x56F6B4, 0x56F516, 0x56F54E, 0x56F6A6,
            0x56F724, 0x56F73D, 0x56F7C4, 0x56F7D3, 0x56F7EC, 0x56F436])
        mapped = {phase: index for phase, index in enumerate(self.read(0x56F88C, 45)) if index != 12}
        self.assertEqual(mapped, {0: 0, 2: 1, 4: 2, 7: 3, 8: 4, 9: 5, 10: 6, 12: 7, 16: 8, 40: 9, 43: 10, 44: 11})

    def test_constants_and_helper_calls(self):
        body = [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(0x56F330, 0x56F858 - 0x56F330), 0x56F330)]
        calls = [op for name, op in body if name == "call"]
        for helper in ("0x490ab0", "0x4b3c80", "0x490bc0", "0x4ba5a0", "0x4eace0"):
            self.assertIn(helper, calls)
        for slot in ("0x3a0", "0x6b8", "0x8b8", "0x374", "0x65c", "0x6c0", "0x6e0", "0x340", "0x320", "0x314",
                     "0x89c", "0x84", "0x720", "0x894", "0x8a8", "0x684", "0x358"):
            self.assertTrue(any(op.endswith(f"+ {slot}]") for op in calls), slot)
        for operand in ("0x29a", "0x5e", "0x211", "0x14", "-0x14"):
            self.assertIn(("push", operand), body)
        self.assertIn(("add", "eax, 0x210"), body)

    def test_pet_helpers(self):
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual(self.word(table + 0x684), 0x4F4230)
            self.assertEqual(self.word(table + 0x320), 0x4B52C0)
            self.assertEqual(self.word(table + 0x894), 0x57A1A0)
            self.assertEqual(self.word(table + 0x89C), 0x57A4A0)
        self.assertEqual([(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(0x4F4230, 0x1A), 0x4F4230)][2:7], [
            ("push", "5"), ("push", "0"), ("mov", "eax, dword ptr [esi]"), ("call", "dword ptr [eax + 0x84]"), ("push", "0x26")])
        self.assertEqual(sha256(self.read(0x4B52C0, 0x76)).hexdigest(), "c5e6eaf6804d0481a2806ceec6f74a01694a687c1df1d4600ffc70a708c4da2c")
        self.assertEqual(sha256(self.read(0x490AB0, 0x36)).hexdigest(), "03f6e148bc60c4b3e0b5a4584ba74e1653154b997a6ff415775020fbf0de0377")
        self.assertEqual([self.word(0x490AE8 + i * 4) for i in range(5)], [0x490AE1, 0x490ACD, 0x490AD2, 0x490AD7, 0x490ADC])


if __name__ == "__main__":
    unittest.main()
