"""Read-only original-byte evidence for States 20 and 26 (entered from Plan 65 playFetch)."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original State 20/26 evidence")
class NativePetStates2026EvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("State 20/26 evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def calls(self, address, size):
        return [i.op_str for i in self.disassembler.disasm(self.read(address, size), address) if i.mnemonic == "call"]

    def test_descriptors_and_entry_helpers(self):
        for table, execute in ((0x5BDF7C, 0x4FC7C0), (0x5BDFBC, 0x4FD1D0)):
            self.assertEqual(struct.unpack("<I", self.read(table + 4, 4))[0], execute)
        self.assertEqual(self.read(0x4DB2B0, 6), bytes.fromhex("b81e000000c3"))  # constant 30
        self.assertEqual(self.read(0x47E620, 0x1E)[-3:], bytes.fromhex("c20400"))  # bit test, RET 4

    def test_state20_body(self):
        self.assertEqual(sha256(self.read(0x4FC7C0, 0x206)).hexdigest(), "24405103ce3dc8526c7bb75321e3e4c4dc5139ec5c0792af42efae284bbf8909")
        self.assertEqual(self.calls(0x4FC7C0, 0x206), [
            "0x59430c", "dword ptr [ecx + 0x90]", "dword ptr [eax + 0x8b8]", "dword ptr [edx + 0x414]",
            "dword ptr [eax + 0x72c]", "0x4db2b0", "ebp", "ebp", "dword ptr [edx + 0x410]", "ebp",
            "dword ptr [eax + 0x8b8]", "0x490bc0", "dword ptr [edi + 0x418]", "dword ptr [edx + 0x4a0]",
            "0x47e620", "dword ptr [edx + 0x38c]", "dword ptr [edx + 0x394]", "dword ptr [edx + 0x274]",
            "dword ptr [eax + 0x5c]", "dword ptr [edx + 0x5c]"])
        body = self.read(0x4FC7C0, 0x206)
        for needle in (b"\x83\xf8\x39", b"\x83\xfa\x0a", b"\x83\xfa\x5a", b"\x83\xff\x19", b"\x6a\x3a", b"\x6a\x32"):
            self.assertIn(needle, body)

    def test_state26_body(self):
        self.assertEqual(sha256(self.read(0x4FD1D0, 0x106)).hexdigest(), "37de5d21dd152430ad85d743f0f51f36ae71fd88a11c7d62cbba55634eda30ed")
        self.assertEqual(self.calls(0x4FD1D0, 0x106), [
            "0x59430c", "dword ptr [edx + 0x8b8]", "dword ptr [edx + 0x4a0]", "0x47e620", "dword ptr [edx + 0x3a0]",
            "dword ptr [eax + 0x270]", "0x490bc0", "0x490a00", "0x490880", "dword ptr [edx + 0x298]",
            "dword ptr [edx + 0x5c]"])
        body = self.read(0x4FD1D0, 0x106)
        for needle in (b"\x68\x9a\x02\x00\x00", b"\x83\xe0\x1e", b"\x83\xc0\x32", b"\x68\x80\x00\x00\x00", b"\x6a\x60"):
            self.assertIn(needle, body)


if __name__ == "__main__":
    unittest.main()
