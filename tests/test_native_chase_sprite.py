"""Read-only original-byte evidence for GoalChaseSprite (table 5be330) and Plan15 chaseSprite (table 5beb38)."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original chaseSprite evidence")
class NativeChaseSpriteEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("chaseSprite evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def body(self, address, size):
        return [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(address, size), address)]

    def name(self, table, index):
        pointer = struct.unpack("<I", self.read(table + index * 4, 4))[0]
        return self.read(pointer, 16).split(b"\0")[0]

    def test_goal14_publishes_plan15_and_target_type(self):
        self.assertEqual(self.name(0x650AAC, 15), b"chaseSprite")
        self.assertEqual(struct.unpack("<I", self.read(0x5BE330 + 4, 4))[0], 0x53A420)
        self.assertEqual(sha256(self.read(0x53A420, 0x152)).hexdigest(), "5c712dc0b83441acb03f42ff306d5ebab7cf4c3298c7068e926eca7fd9596fe3")
        body = self.body(0x53A420, 0x152)
        self.assertIn(("mov", "dword ptr [esi + 0x44], 0xf"), body)
        self.assertIn(("mov", "dword ptr [esi + 0x68], eax"), body)
        self.assertIn(("mov", "dword ptr [esi + 0x3c], edi"), body)
        self.assertEqual([op for name, op in body if name == "call"], [
            "0x59430c", "dword ptr [edx + 0x358]", "dword ptr [edx + 0x364]", "dword ptr [eax + 0xc]",
            "dword ptr [edx + 0x14]", "0x4eace0", "0x4032e0", "dword ptr [eax + 4]", "dword ptr [eax + 4]",
            "dword ptr [edx + 0x26c]"])

    def test_plan15_constructor_table_and_body(self):
        self.assertEqual(self.name(0x64CC3C, 16), b"chaseSprite")
        self.assertEqual(self.read(0x556510, 5), b"\xa1" + struct.pack("<I", 0x651088 + 16 * 4))
        self.assertEqual(struct.unpack("<I", self.read(0x5BEB38 + 4, 4))[0], 0x556550)
        self.assertEqual(sha256(self.read(0x556550, 0x284)).hexdigest(), "547ced471ad7bdf3d524f8c7eb59ed1342b6f269d4296d58b4d9bfc273c926e2")
        self.assertEqual(sha256(self.read(0x5567D4, 13 * 4)).hexdigest(), "b67872de947a737cd713475f339974c47f537c1c6f88d7afb47dd742524a10bb")
        targets = struct.unpack("<13I", self.read(0x5567D4, 13 * 4))
        self.assertEqual([targets[i] for i in (0, 1, 2, 4, 8, 9, 12)], [0x5565DC, 0x556689, 0x5566C1, 0x5566DD, 0x556726, 0x55675C, 0x556785])
        body = self.body(0x556550, 0x284)
        for constant in (("push", "0x22"), ("push", "0x1cf"), ("push", "0x61"), ("cmp", "dword ptr [eax + 4], 0x51"),
                         ("cmp", "dword ptr [edi + 0x40], 5"), ("mov", "dword ptr [esi + 0x3d80], 0x19")):
            self.assertIn(constant, body)


if __name__ == "__main__":
    unittest.main()
