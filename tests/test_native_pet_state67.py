"""Read-only original-byte evidence for State67 suckle (descriptor 5bf6b4)."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original State67 evidence")
class NativePetState67EvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("State67 evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def body(self, address, size):
        return [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(address, size), address)]

    def test_execute_body_and_call_order(self):
        self.assertEqual(struct.unpack("<I", self.read(0x5BF6B4 + 4, 4))[0], 0x578240)
        self.assertEqual(sha256(self.read(0x578240, 0x4CB)).hexdigest(), "b4dba8464b93f627ecace6e83be867816757472db668b9fad5eee0dc34a8b8a0")
        calls = [op for name, op in self.body(0x578240, 0x4CB) if name == "call"]
        self.assertEqual(calls[:11], ["0x59430c", "0x481e80", "dword ptr [edx + 0xe8]", "0x456ff0", "0x456ff0", "0x481e80",
                                      "0x4ba5a0", "dword ptr [edi + 0x6c0]", "dword ptr [edx + 0x47c]", "dword ptr [edx + 0x8b8]", "0x481e80"])
        self.assertIn("dword ptr [eax + 0x308]", calls)
        self.assertEqual(calls.count("ebp"), 2)
        for compare in ("ebp, 0x4b", "ebp, 0x64", "eax, 0x44", "eax, 0x5f", "eax, 0x1e", "edx, 0x14", "ecx, 0xa"):
            self.assertIn(("cmp", compare), self.body(0x578240, 0x4CB))

    def test_helpers_rand_sprintf_and_omission(self):
        imports = {imp.address: imp.name for entry in self.pe.DIRECTORY_ENTRY_IMPORT for imp in entry.imports}
        self.assertEqual(imports[0x5A73A8], b"rand")
        self.assertEqual(imports[0x5A7324], b"sprintf")
        self.assertEqual(sha256(self.read(0x456FF0, 0x20)).hexdigest(), "b6e6cee3f4d3da6017da0a61496e82a7af8f0fe254889deb5ca0126b4bf7c654")
        self.assertIn(("mov", "byte ptr [edx + ecx + 0x35cc], al"), self.body(0x456FF0, 0x20))
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual(struct.unpack("<I", self.read(table + 0x308, 4))[0], 0x535400)
            self.assertEqual(struct.unpack("<I", self.read(table + 0x2A8, 4))[0], 0x519180)
        self.assertEqual(self.body(0x535400, 0x20)[-2:], [("mov", "eax, 0x66b360"), ("ret", "4")])
        self.assertEqual(self.read(0x63A7A0, 3), b"%d\x00")
        self.assertEqual(self.body(0x519180, 3), [("ret", "8")])
        self.assertEqual(self.body(0x48FE80, 4), [("mov", "eax, dword ptr [ecx + 8]"), ("ret", "")])


if __name__ == "__main__":
    unittest.main()
