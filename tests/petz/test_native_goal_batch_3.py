"""Read-only original-byte evidence for goal batch 3 execute bodies."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile

# (descriptor table, execute, size, sha256) for each connected goal body.
BODIES = (
        (0x5BE614, 0x542B10, 0x14B, "31db52e1dea62cfe88157bc6a96d55d3fdc52b99d740af468af538d5234a748a"),
        (0x5BE9C0, 0x54F880, 0x144, "a28aa45e4d4f37a53828316e9b0ab4fc8452382c9ac5faee99231dd78c5a1e8c"),
        (0x5BE3BC, 0x537AF0, 0x130, "4362526dbabde62e14e18634fac5f48792db7f0d21d0bc2b5f1d51893f164b7a"),
        (0x5BE9E8, 0x5505D0, 0x15F, "068a0980d2d724e93af3bf58ca20f904116c5712349fe55848403ac7c2b4b297"),
        (0x5BE7B8, 0x547C70, 0x16C, "f31db51866011fa42062009db06337fddeca9781672b1fe3bb6c08a3fb9987b7"),
        (0x5BE4D4, 0x53FBB0, 0x1FC, "f8c5afb51a86e5c58cd76544ead9f3536e4368436d4ae1c9c3af87ad82a6e49a"),
        (0x5BE7A4, 0x547970, 0x2A6, "15c94083f581abf8294d230cb38d85c74c180ba2ec60e17c2c11db35989f8ec5"),
        (0x5BE790, 0x5471D0, 0x22B, "f7f6730088d1d3d455e1310fdd9204bda5b4c04bbd4c1cb14f4078391f6d6a01"),
        (0x5BE510, 0x540530, 0x24F, "ad46d4ca204a7587efc366ad24e7d23ed139d15671327b0e15d51524be6c508c"),
        (0x5BE524, 0x5407E0, 0x200, "224e9ed32e51585a53b27bb78e62b31f8102ec8b3eb3bd5251e6c943482409ff"),
        (0x5BE394, 0x538440, 0x190, "bf4cbb2d811066efb00f436b5cf75f940600915aa2dd36ad4e88e669e5b6cf73"),
        (0x5BE830, 0x549970, 0x239, "f03234048d0ab26624f4083f88eff35a2e7c07774d0a8ee1e6db371a4cf07ead"),
        (0x5BE27C, 0x53C5F0, 0x2D7, "6c199ae943b1f151b0afb36b7f7ba442286e65885e2f392df55208fdf1a6ae6e"),
        (0x5BE970, 0x54E060, 0x1E1, "175d50a77db65e0687d47acb92f782f58553159abdcc6b59628352ebb4e9fc57"),
        (0x5BE2E0, 0x53B290, 0x2B4, "2b44f9c58087368191512e96efb14f6b9793c40a53de89e3effa6f9cad486282"),
        (0x5BE574, 0x5415B0, 0x43D, "545cbe7ec361e56099169474d449b93de710ddb38223544d9b50f5fee4f27dd6"),
)
# Plan IDs each body stores into +44 as immediates; Plan64/83 choices go through EAX.
PLANS = {
    0x542B10: {0x31, 0x60}, 0x54F880: {0x62, 0x60}, 0x537AF0: {6, 0x60},
    0x5505D0: {0x40, 0x60, 0x6A}, 0x547C70: {0x47}, 0x53FBB0: {0x23, 0xA}, 0x547970: {0x46, 0x60, 0xA},
    0x5471D0: {0x45}, 0x540530: {0x24, 0x27, 0x60}, 0x5407E0: {0x16, 0x20, 0x22, 0x35},
    0x538440: {0x15, 0x60}, 0x549970: {0x2C, 0x26, 0x4C}, 0x53C5F0: {0x17, 0x18, 0x35, 0x56, 0x60},
    0x54E060: {0x5D}, 0x53B290: {0x35}, 0x5415B0: {0x1A, 0x29, 0x44, 8},
}


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original goal evidence")
class NativeGoalBatch3EvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Goal evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def test_tables_bind_execute_bodies_with_pinned_bytes(self):
        for table, execute, size, digest in BODIES:
            with self.subTest(table=hex(table)):
                self.assertEqual(struct.unpack("<I", self.read(table + 4, 4))[0], execute)
                self.assertEqual(sha256(self.read(execute, size)).hexdigest(), digest)
                last = list(self.disassembler.disasm(self.read(execute, size), execute))[-1]
                self.assertEqual((last.mnemonic, last.op_str), ("ret", "8"))

    def test_plan_constants(self):
        for table, execute, size, _ in BODIES:
            stored = set()
            for i in self.disassembler.disasm(self.read(execute, size), execute):
                if i.mnemonic == "mov" and "+ 0x44], 0x" in i.op_str and ("esi" in i.op_str or "edi" in i.op_str):
                    stored.add(int(i.op_str.split(", ")[1], 16))
                if i.mnemonic == "mov" and i.op_str.endswith("+ 0x44], 8"):
                    stored.add(8)
                if i.mnemonic == "mov" and i.op_str.endswith("+ 0x44], 6"):
                    stored.add(6)
            with self.subTest(execute=hex(execute)):
                self.assertTrue(PLANS[execute] <= stored, (sorted(PLANS[execute]), sorted(stored)))


    def test_train_tricks_phases_banners_and_pair_check(self):
        self.assertEqual(struct.unpack("<I", self.read(0x5BE9D4 + 4, 4))[0], 0x54FA20)
        self.assertEqual(sha256(self.read(0x54FA20, 0x328)).hexdigest(), "2c0986a7253e20ac2e4fa941367ac3b4d99e177769ec39ea7927242abce48e5a")
        self.assertEqual(list(struct.unpack("<6I", self.read(0x54FD48, 24))), [0x54FB65, 0x54FBA0, 0x54FBEA, 0x54FC3B, 0x54FC88, 0x54FD00])
        body = [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(0x54FA20, 0x328), 0x54FA20)]
        for store in ("dword ptr [esi + 0x44], 0x67", "dword ptr [esi + 0x44], 0x60", "dword ptr [esi + 0x44], 0x40",
                      "dword ptr [esi + 0x44], 0x35", "dword ptr [esi + 0x68], 0x1ff", "dword ptr [esi + 0x70], 3"):
            self.assertIn(("mov", store), body)
        for offset in ("esi, 0x1d40", "esi, 0x18c0"):
            self.assertIn(("add", offset), body)
        self.assertEqual([op for name, op in body if name == "call"].count("0x4b3c80"), 2)
        self.assertIn(("call", "dword ptr [edx + 0x334]"), body)
        self.assertIn(("cmp", "edx, 0x5a"), body)
        self.assertEqual(struct.unpack("<I", self.read(0x5B88C0 + 0x334, 4))[0], 0x4B5750)


if __name__ == "__main__":
    unittest.main()
