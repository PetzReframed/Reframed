"""Read-only original-byte evidence for Plan16 chewOnSprite (table 5beb28)."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original chewOnSprite evidence")
class NativePlanChewOnSpriteEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("chewOnSprite evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def body(self):
        return [(i.mnemonic, i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32).disasm(self.read(0x556850, 0x621), 0x556850)]

    def test_descriptor_name_and_phase_tables(self):
        self.assertEqual(struct.unpack("<I", self.read(0x5BEB28 + 4, 4))[0], 0x556850)
        name = struct.unpack("<I", self.read(0x651088 + 17 * 4, 4))[0]
        self.assertEqual(self.read(name, 13), b"chewOnSprite\x00")
        self.assertEqual(list(self.read(0x556EA0, 23)), [0, 10, 1, 10, 2, 10, 10, 3, 4, 10, 10, 10, 5, 10, 10, 10, 6, 10, 7, 10, 8, 10, 9])
        self.assertEqual(struct.unpack("<11I", self.read(0x556E74, 44)), (
            0x5568B2, 0x556942, 0x556AF5, 0x556B12, 0x556B41, 0x556C95, 0x556D47, 0x556D6A, 0x556DF2, 0x556E1D, 0x556CC2))

    def test_body_hash_call_order_and_constants(self):
        self.assertEqual(sha256(self.read(0x556850, 0x621)).hexdigest(), "742345530d3e0900228ad75a47c47b0bfda3de3d75301fa2c2f1254f642ee113")
        body = self.body()
        self.assertEqual([op for name, op in body if name == "call"], ['0x59430c', 'dword ptr [eax + 0x740]', 'dword ptr [0x5a73a8]', '0x4783f0', '0x4783f0', '0x4783f0', '0x4783f0', '0x490bc0', '0x490bc0', 'dword ptr [ebp + 0x6b4]', 'dword ptr [eax + 0x318]', '0x4783f0', '0x4783f0', '0x4783f0', '0x4783f0', '0x4783f0', '0x4783f0', '0x4783f0', '0x4783f0', '0x4783f0', '0x4783f0', '0x4783f0', '0x4783f0', 'dword ptr [edx + 0x374]', 'dword ptr [eax + 0x68]', '0x490bc0', 'dword ptr [edx + 0x3ac]', 'dword ptr [eax + 0x65c]', 'dword ptr [edx + 0x58]', 'dword ptr [eax + 0x68]', 'ebp', 'dword ptr [edx + 0x68]', '0x4783f0', 'dword ptr [eax + 0x18c]', 'dword ptr [edx + 0x410]', 'ebp', 'dword ptr [edx + 0xe8]', 'dword ptr [eax + 0x68]', '0x4783f0', 'dword ptr [edx + 0x18c]', 'ebp', 'dword ptr [edx + 0xe8]', 'dword ptr [eax + 0x68]', 'dword ptr [edx + 0x748]', 'dword ptr [edx + 0x6d0]', 'dword ptr [edx + 0x358]', 'dword ptr [edx + 0x36c]', 'dword ptr [edx + 0x50]', 'dword ptr [edx + 0x6e0]', 'dword ptr [edx + 0x410]', 'dword ptr [0x5a73a8]', 'dword ptr [edx + 0xe8]', 'dword ptr [eax + 0xc]', '0x4eace0', 'dword ptr [ebp + 0x8a8]', 'dword ptr [edx + 0x54]', 'dword ptr [edx + 0x748]', 'dword ptr [eax + 0xe8]', 'dword ptr [edx + 0xc]', '0x4eace0', 'dword ptr [ebp + 0x8a8]', 'dword ptr [eax + 0x54]', 'dword ptr [eax + 0x58]'])
        for store in ("dword ptr [edi + 0x50], 0xffffffe0", "dword ptr [edi + 0x50], 0x20", "dword ptr [edi + 0x50], 0xffffffc0",
                      "dword ptr [edi + 0x50], 0x40", "dword ptr [edi + 0xb4], 0xa0", "dword ptr [edi + 0xb4], 0x25c",
                      "dword ptr [edi + 0xb0], 0x5a", "dword ptr [edi + 0xb0], 0x5c"):
            self.assertIn(("mov", store), body)
        for compare in ("edx, 0x19", "eax, 0x20", "eax, 0xa", "edx, 0xa", "dword ptr [edi + 0x3c], 0x2d"):
            self.assertIn(("cmp", compare), body)


if __name__ == "__main__":
    unittest.main()
