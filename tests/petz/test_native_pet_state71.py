"""Read-only original-byte evidence for Pet+63c and State71 (descriptor 5bdedc)."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original State71 evidence")
class NativePetState71EvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("State71 evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def body(self, address, size):
        return [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(address, size), address)]

    def test_pet_tables_bind_plus63c_and_plus6c0(self):
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual(struct.unpack("<I", self.read(table + 0x63C, 4))[0], 0x4F3900)
            self.assertEqual(struct.unpack("<I", self.read(table + 0x6C0, 4))[0], 0x4F4A30)
        self.assertEqual(self.body(0x4F4A30, 0x1B), [
            ("mov", "edx, dword ptr [esp + 4]"), ("mov", "eax, dword ptr [ecx]"), ("push", "0"),
            ("push", "0x9c4"), ("push", "0"), ("push", "edx"), ("push", "1"),
            ("call", "dword ptr [eax + 0xdc]"), ("ret", "4")])

    def test_plus63c_retargets_stores_and_enters_state71(self):
        self.assertEqual(sha256(self.read(0x4F3900, 0x8B)).hexdigest(), "945ff66cf2296e7aeabbf923a8565ab4243dfb91e910cf414a5ff48233cd1616")
        body = self.body(0x4F3900, 0x8B)
        self.assertEqual(body[-1], ("ret", "0x10"))
        for store in ("dword ptr [esi + 0x3c8c], edx", "dword ptr [esi + 0x4b30], ecx", "byte ptr [esi + 0x3c90], al"):
            self.assertIn(("mov", store), body)
        self.assertEqual([op for name, op in body if name == "call"], [
            "dword ptr [edx + 4]", "dword ptr [edx + 0x84]", "0x4d32f0"])
        self.assertIn(("push", "0x47"), body)

    def test_state71_descriptor_and_execute_body(self):
        self.assertEqual(self.body(0x4FAD50, 0x19)[2:5], [
            ("mov", "esi, ecx"), ("push", "0x47"), ("call", "0x524a40")])
        self.assertIn(("mov", "dword ptr [esi], 0x5bdedc"), self.body(0x4FAD50, 0x19))
        self.assertEqual(struct.unpack("<I", self.read(0x5BDEDC + 4, 4))[0], 0x4FADF0)
        self.assertEqual(sha256(self.read(0x4FADF0, 0x3BA)).hexdigest(), "5ce0f7dff43d791f4c006f0cfebddab1041aef970ff242a3829d1fcda6263134")
        body = self.body(0x4FADF0, 0x3BA)
        self.assertEqual(body[-1], ("ret", "0xc"))
        self.assertEqual([op for name, op in body if name == "call"], [
            "0x59430c", "dword ptr [edx + 0xdc]", "dword ptr [edx + 0x8b8]", "dword ptr [edx + 0x600]",
            "dword ptr [eax + 0x328]", "0x4783f0", "dword ptr [eax + 0xc]", "dword ptr [eax + 0x5c]",
            "dword ptr [eax + 0x4a0]", "dword ptr [edx + 0xe8]", "dword ptr [ebp + 0xf8]",
            "dword ptr [edi + 0xe8]", "dword ptr [edi + 0xf8]", "0x594300", "0x594300",
            "dword ptr [edx + 0x38]", "dword ptr [edx + 0xdc]", "dword ptr [edx + 0x94]",
            "dword ptr [eax + 0x8c8]", "dword ptr [edx + 0xdc]", "dword ptr [eax + 0x8b8]",
            "dword ptr [edx + 0x4a0]", "dword ptr [edx + 0x5c]"])
        for compare in ("edi, 0x47", "eax, 0x37", "dword ptr [esi + 0x3c8c], 0x46", "eax, 0x1e",
                        "dword ptr [esi + 0x3c8c], 0x4c", "eax, 0xa"):
            self.assertIn(("cmp", compare), body)
        for push in ("0x12", "0xa", "0x20a", "3", "4"):
            self.assertIn(("push", push), body)
        self.assertEqual(struct.unpack("<dd", self.read(0x5A9570, 16)), (0.5, 0.0))


if __name__ == "__main__":
    unittest.main()
