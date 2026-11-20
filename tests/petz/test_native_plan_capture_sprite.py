"""Read-only original-byte evidence for Plan9 captureSprite (table 5beb98)."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original captureSprite evidence")
class NativePlanCaptureSpriteEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("captureSprite evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def dword(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def test_descriptor_and_phase_tables(self):
        self.assertEqual(self.dword(0x5BEB98 + 4), 0x554AC0)
        table = [self.dword(0x554EE4 + 4 * i) for i in range(10)]
        phases = {i: table[b] for i, b in enumerate(self.read(0x554F0C, 0x31)) if b != 9}
        self.assertEqual(table[9], 0x554C31)
        self.assertEqual(phases, {0: 0x554B3D, 4: 0x554CBB, 7: 0x554CDB, 8: 0x554CF2, 36: 0x554D33,
                                  40: 0x554DFC, 43: 0x554E3D, 44: 0x554E6C, 48: 0x554E89})

    def test_body_hash_constants_and_call_order(self):
        body = self.read(0x554AC0, 0x422)
        self.assertEqual(sha256(body).hexdigest(), "dd4d7f4fdc8940c3df0b4b7ded3fb94239935c672a6cce8bfadce2123c027023")
        code = [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(body, 0x554AC0)]
        self.assertEqual(code[0], ("sub", "esp, 0x10"))
        self.assertEqual([op for name, op in code if name == "call"], [
            "0x59430c", "dword ptr [edx + 0x36c]", "dword ptr [edx + 0x18c]", "dword ptr [eax + 0x18c]",
            "dword ptr [edx + 0x72c]", "0x4db210", "dword ptr [edx + 4]", "dword ptr [edx + 0x68]",
            "dword ptr [edx + 0x740]", "dword ptr [0x5a73a8]", "dword ptr [eax + 0x6b8]", "dword ptr [edx + 0x33c]",
            "dword ptr [edx + 0x358]", "dword ptr [edx + 0x50]", "dword ptr [edx + 0x744]", "dword ptr [eax + 0x6e8]",
            "dword ptr [edx + 0x68]", "dword ptr [eax + 0xc]", "0x4eace0", "dword ptr [edx + 0x8a8]",
            "dword ptr [eax + 0x54]", "dword ptr [edx + 0x318]", "dword ptr [edx + 0xbc]", "dword ptr [edx + 0x38]",
            "dword ptr [edx + 0x740]", "dword ptr [edx + 4]", "dword ptr [edx + 0x6b8]", "dword ptr [edx + 0x744]",
            "dword ptr [eax + 0xe8]", "dword ptr [edx + 0x654]", "dword ptr [edx + 0x58]", "dword ptr [eax + 0x68]",
            "dword ptr [edx + 0x6b0]", "dword ptr [edx + 0xc]", "0x4eace0", "dword ptr [eax + 0x8a8]",
            "dword ptr [edx + 0x54]", "dword ptr [eax + 0x58]"])
        for compare in ("eax, 0x64", "eax, 0x30", "edx, 0xa", "eax, 0xa", "eax, 2", "eax, 3"):
            self.assertIn(("cmp", compare), code)
        for store in ("dword ptr [esi + 0x3d68], 0x40", "dword ptr [esi + 0x3d6c], 2", "dword ptr [esi + 0x3d60], 0x64",
                      "dword ptr [esi + 0x3d64], 0xffffff9c", "dword ptr [esi + 0x3c80], 0x80", "dword ptr [edi + 0x34], 5"):
            self.assertIn(("mov", store), code)
        self.assertEqual(self.read(0x4DB210, 6), bytes.fromhex("b80c000000c3"))


if __name__ == "__main__":
    unittest.main()
