"""Read-only original-byte evidence for Plan8 bounceOffShelf (table 5beba8)."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original bounceOffShelf evidence")
class NativePlanBounceOffShelfEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("bounceOffShelf evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def dword(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def test_descriptor_name_and_phase_table(self):
        self.assertEqual(self.dword(0x5BEBA8 + 4), 0x5543D0)
        self.assertEqual(self.dword(0x5BEC28 - 8 * 0x10 + 4), 0x5543D0)
        self.assertEqual(self.pe.get_string_at_rva(self.dword(0x6510AC) - 0x400000), b"bounceOffShelf")
        self.assertEqual([self.dword(0x554A54 + 4 * i) for i in range(9)], [
            0x554453, 0x554508, 0x554991, 0x554991, 0x5545FC, 0x554991, 0x5549C6, 0x554991, 0x5549EE])

    def test_body_hash_constants_and_call_order(self):
        body = self.read(0x5543D0, 0x682)
        self.assertEqual(sha256(body).hexdigest(), "08675b81303e02ace3982441f7c7604006ce4f8e6949e86e62c880d321bdb9c3")
        code = [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(body, 0x5543D0)]
        self.assertEqual(code[-1], ("ret", "8"))
        self.assertEqual([op for name, op in code if name == "call"], [
            "0x59430c", "dword ptr [edx + 0x2e8]", "dword ptr [eax + 0x350]", "dword ptr [edx + 0x58]",
            "dword ptr [eax + 0x740]", "dword ptr [edx + 0x18c]", "0x4e0950", "dword ptr [edx + 0x6b8]", "0x4032e0",
            "dword ptr [edx + 0x3bc]", "0x4e0950", "dword ptr [edx + 0x28]", "0x4032e0", "dword ptr [edi + 0xe8]",
            "dword ptr [edi + 0xf8]", "dword ptr [eax + 0x374]", "dword ptr [edx + 0x68]", "dword ptr [edx + 0x58]",
            "dword ptr [eax + 0x374]", "0x490880", "0x4e0950", "dword ptr [eax + 0x298]", "0x4032e0", "0x4e0950",
            "dword ptr [0x5a73a8]", "dword ptr [ebp + 0x2a4]", "0x4032e0", "dword ptr [edx + 0xc]",
            "dword ptr [eax + 0x34c]", "0x463ff0", "dword ptr [edx + 0x384]", "dword ptr [0x5a73a8]", "0x59430c",
            "0x4e0950", "dword ptr [edx + 0x34c]", "0x4032e0", "0x4cdec0", "0x490bc0", "0x490bc0", "0x490a00",
            "0x490bc0", "0x490bc0", "0x490a00", "dword ptr [edx + 0x298]", "dword ptr [edx + 0x274]",
            "dword ptr [edx + 8]", "0x463fe0", "dword ptr [eax + 0x84]", "dword ptr [edx + 0xbc]",
            "dword ptr [eax + 0x374]", "0x490bc0", "0x469b20", "dword ptr [edx + 0x6e0]", "dword ptr [edx + 0x50]",
            "dword ptr [0x5a73a8]", "dword ptr [edx + 0x68]", "dword ptr [eax + 0xc]", "0x4eace0",
            "dword ptr [edx + 0x8a8]", "dword ptr [eax + 0x54]", "dword ptr [eax + 0x58]"])
        for compare in ("eax, 0x32", "eax, 0x4b", "dword ptr [ecx + 0x40], 5", "dword ptr [eax + 4], 0x2e",
                        "edx, 0x5a", "edx, 0x50", "dword ptr [edi + 4], 8", "eax, -0x4b"):
            self.assertIn(("cmp", compare), code)
        for push in ("0x38", "0x3c", "0x19", "0x3e", "0x23", "0x32", "-0x23", "-0x32", "0x5a", "0x64"):
            self.assertIn(("push", push), code)
        self.assertEqual(self.read(0x4EACE0, 6), bytes.fromhex("a1f8ac6600c3"))
        self.assertEqual(self.read(0x480A60, 8), bytes.fromhex("c681153000000" "1c3"))

    def test_phase60_sound_handle_is_twenty_bytes_of_the_plan_frame(self):
        # 0xb8 bytes of locals below the SEH record, then four saved registers: locals are [esp+0x10, esp+0xc8).
        # With the five arguments of Case +2a4 pushed, lea edx,[esp+0xc8] is [esp+0xb4]: the frame's last 20 bytes.
        code = [(i.address, i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(0x5543D0, 0x682), 0x5543D0)]
        self.assertEqual([c[1:] for c in code[5:10]], [("sub", "esp, 0xb8"), ("mov", "eax, dword ptr [esp + 0xc8]"),
                                                      ("push", "ebx"), ("push", "ebp"), ("push", "esi")])
        call = code.index((0x5546CD, "call", "dword ptr [ebp + 0x2a4]"))
        start = code.index((0x554699, "push", "0"))
        self.assertEqual([c[2] for c in code[start:call] if c[1] == "push"], ["0", "0", "0x64", "0", "edx", "edx"])
        self.assertEqual([c[1:] for c in code[call - 2:call]], [("lea", "edx, [esp + 0xc8]"), ("push", "edx")])
        # Case +2a4 is AlpoSprite::PlaySoundIndex 4a8c90: it passes that pointer to XSoundPlay 48c040 as the
        # result buffer (push esi) and returns it (mov eax, esi; ret 0x18).
        self.assertEqual(self.dword(0x5BA5C8 + 0x2A4), 0x4A8C90)
        self.assertEqual(self.read(0x4A8CB0, 4), bytes.fromhex("8b742418"))
        self.assertEqual(self.read(0x4A8CC4, 15), bytes.fromhex("56e87633feff8bc65e83c410c21800"))


if __name__ == "__main__":
    unittest.main()
