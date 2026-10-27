"""Read-only original-byte evidence for nip States 76/77 and Pet +5b0/+5b4/+5b8."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original nip evidence")
class NativePetStateNipEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Nip evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def dword(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def calls(self, start, end):
        return [i.op_str for i in self.disassembler.disasm(self.read(start, end - start), start) if i.mnemonic == "call"]

    def test_descriptors_and_pet_slots(self):
        self.assertEqual(self.dword(0x5BF3EC + 4), 0x52E940)
        self.assertEqual(self.dword(0x5BF3FC + 4), 0x52EDC0)
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual([self.dword(table + slot) for slot in (0x5B0, 0x5B4, 0x5B8)], [0x52F540, 0x52F4E0, 0x52F6D0])

    def test_body_hashes(self):
        for start, end, digest in (
            (0x52E940, 0x52ED17, "ecd6f276d0483b2789e5c667bb2f279888a67d9722ca4d8622f627786341be4c"),
            (0x52EDC0, 0x52F189, "928acece268cbdb23a1cd3c6d7950a517200c433f312731838dd85b4f98b0a36"),
            (0x52F540, 0x52F6C5, "3eb0c047b3ed985bfe54dd9dd7a705d1e69cb020ed36f8e330f527149e1c5e1f"),
            (0x52F4E0, 0x52F53F, "b04fdab4e8d0f8224fc8dc0df1219270ee2421ab811cf20a72070d21d8be6eda"),
            (0x52F6D0, 0x52F759, "4cae0685c4a3e83fd093f0224e9c45a1336b94f4c991137d6ff7fb244c56bb66"),
        ):
            self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest, hex(start))
        self.assertEqual(sha256(self.read(0x52F75C, 0x20 + 0xC2)).hexdigest(), "7e799ca56b0a5235f82f1c2b6eb278bcd0ed55e99dc0d4e00d12b170141e61d9")

    def test_choice_and_end_call_order(self):
        self.assertEqual(self.calls(0x52F540, 0x52F6C5), [
            "dword ptr [edx + 0x374]", "dword ptr [eax + 0x374]", "0x490760", "dword ptr [0x5a73a8]",
            "dword ptr [edx + 0x8f4]", "dword ptr [edi + 0x374]", "dword ptr [edi + 0x3e0]", "dword ptr [edx + 0x374]",
            "0x490bc0", "0x490760", "dword ptr [edi + 0xe8]", "dword ptr [edi + 0x90]"])
        self.assertEqual(self.calls(0x52F4E0, 0x52F53F), [
            "dword ptr [eax + 0x10]", "dword ptr [edx + 0x3a0]", "dword ptr [eax + 0x84]", "dword ptr [edx + 0x5c]"])


if __name__ == "__main__":
    unittest.main()
