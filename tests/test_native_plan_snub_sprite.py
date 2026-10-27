"""Read-only original-byte evidence for Plan86 snubSprite (descriptor 5befa8)."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original snubSprite evidence")
class NativePlanSnubSpriteEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("snubSprite evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def body(self, address, size):
        return [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(address, size), address)]

    def test_constructor_name_slot_and_descriptor(self):
        constructor = self.body(0x5694E0, 0x1F)
        self.assertEqual(constructor[0], ("mov", "eax, dword ptr [0x6511e4]"))
        self.assertIn(("mov", "dword ptr [esi], 0x5befa8"), constructor)
        # The plan-name pointer slots start at 0x651088; plan86 is entry 87.
        self.assertEqual(struct.unpack("<I", self.read(0x651088 + 87 * 4, 4))[0], 0x64CF60)
        self.assertEqual(self.read(0x64CF60, 11), b"snubSprite\x00")
        self.assertEqual(struct.unpack("<I", self.read(0x5BEFA8 + 4, 4))[0], 0x569520)

    def test_execute_body_phase_map_and_call_order(self):
        self.assertEqual(sha256(self.read(0x569520, 0x38B)).hexdigest(), "2259f63ca75f5958f03c9249631b07fb32cb0a88cb73617186105314a8014839")
        self.assertEqual(struct.unpack("<10I", self.read(0x5698AC, 40)), (
            0x569573, 0x56962D, 0x569642, 0x569684, 0x5696BD, 0x569728, 0x5697C4, 0x569858, 0x569842, 0x5695B0))
        self.assertEqual(list(self.read(0x5698D4, 21)), [0, 9, 9, 9, 1, 9, 2, 9, 3, 9, 4, 9, 5, 9, 6, 9, 7, 9, 9, 9, 8])
        body = self.body(0x569520, 0x38B)
        self.assertEqual(body[-1], ("ret", "8"))
        self.assertIn(("cmp", "eax, 0x14"), body)
        self.assertEqual([op for name, op in body if name == "call"], [
            "0x59430c", "dword ptr [eax + 0x3c8]", "dword ptr [edx + 0x740]", "dword ptr [eax + 0x6b8]",
            "dword ptr [edx + 0x358]", "dword ptr [eax + 0x260]", "dword ptr [eax + 0x50]",
            "dword ptr [edx + 0xc]", "dword ptr [edx + 0x4dc]", "dword ptr [eax + 0x68]",
            "dword ptr [edx + 0x6e0]", "dword ptr [edx + 0xdc]",
            "dword ptr [edx + 0xc]", "dword ptr [edx + 0x4dc]", "dword ptr [eax + 0x68]",
            "dword ptr [0x5a73a8]", "dword ptr [edx + 0x68]",
            "dword ptr [eax + 0x740]", "dword ptr [edx + 0x548]", "dword ptr [edx + 4]", "dword ptr [edx + 0x6b4]",
            "dword ptr [edx + 0xc]", "dword ptr [edx + 0x4dc]", "dword ptr [eax + 0x68]", "dword ptr [edx + 0x548]",
            "dword ptr [edx + 0x68]", "0x4eace0", "dword ptr [ebp + 0x790]", "dword ptr [eax + 0xc]", "0x4eace0",
            "dword ptr [ebp + 0x8a8]", "dword ptr [edx + 0x54]", "dword ptr [edx + 0x58]"])
        for operand in ("0x130", "0x132", "0x9c4", "0x14", "0x10", "0xc", "0x15"):
            self.assertIn(("push", operand), body)
        for compare in ("dword ptr [eax + 4], 0x17", "edx, 0x32"):
            self.assertIn(("cmp", compare), body)
        for store in ("dword ptr [esi + 0x3d68], 0x20", "byte ptr [esi + 0x3d72], 1", "dword ptr [esi + 0x3d80], 7",
                      "dword ptr [edi + 0x70], edx", "dword ptr [edi + 0x74], eax"):
            self.assertIn(("mov", store), body)


if __name__ == "__main__":
    unittest.main()
