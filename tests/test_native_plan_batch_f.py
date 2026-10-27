"""Read-only original-byte evidence for Plans 59/60/89/97 and their recovered helpers."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile

PLANS = {
    # id: (name, vtable, execute, end, table, table_entries, map, map_bytes)
    59: ("newbornCrawl", 0x5BEDF8, 0x5614A0, 0x56190C, 0x56190C, 9, 0x561930, bytes([0, 8, 1, 8, 2, 8, 3, 8, 4, 8, 5, 8, 8, 8, 8, 8, 6, 8, 8, 8, 7])),
    60: ("nipAtPet", 0x5BEE08, 0x561990, 0x561B38, 0x561B38, 4, 0x561B48, bytes([0] + [3] * 3 + [1] + [3] * 35 + [2, 3, 3, 3, 1])),
    89: ("spraySprite", 0x5BEFD8, 0x56A070, 0x56A278, 0x56A278, 6, 0x56A290, bytes([0, 5, 5, 5, 1, 5, 5, 2, 3, 5, 5, 5, 4])),
    97: ("switchSprite", 0x5BF058, 0x56C210, 0x56C644, 0x56C644, 12, 0x56C674, bytes([0, 1, 11, 11, 2, 1, 11, 11, 3, 4, 11, 11, 5, 11, 11, 11, 6, 1, 7, 11, 8, 11, 11, 11, 9, 11, 11, 11, 10])),
}
HASHES = {
    (0x5614A0, 0x56190C): "21ab0422865a9c2bba5d43f1f9330bf39ace0fac6ac1d22eed8a5cfe4de80941",
    (0x561990, 0x561B38): "40d37a290244767af35909bcfb12eea573e54f25f56a50e3c8e5074eb86e31ba",
    (0x56A070, 0x56A278): "2747a6afdce08dcae43efa74d717d7f431a64418512452404032446a4a0bdba7",
    (0x56C210, 0x56C644): "a9a18cd5bcb45d148f390ab4d12f90dc939848cd82145147eeb1d5a503ec4628",
    (0x56C7A0, 0x56C9EF): "ab81cd2969ccd2e4de1f4f94402b954b4341214fc06f0d48b709bb5513c9eb2d",
    (0x5816F0, 0x5817A2): "c6db7beff12a4ec7af368a3bd7ad77acd8d61262ff54dbcb08b15a2aef289725",
    (0x4F4B90, 0x4F4C0E): "c080d07208391209ed946c64fdbd24f29fc50c2cc80d038beb5a6afa604149e8",
}


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original plan batch F evidence")
class NativePlanBatchFEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Plan batch F evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def dword(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def body(self, start, end):
        return [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(start, end - start), start)]

    def test_descriptors_names_tables_and_maps(self):
        for plan_id, (name, vtable, execute, end, table, entries, phase_map, map_bytes) in PLANS.items():
            with self.subTest(plan=name):
                self.assertEqual(self.dword(vtable + 4), execute)
                slot = 0x651088 + (plan_id + 1) * 4
                self.assertEqual(self.read(self.dword(slot) - 0x400000 + 0x400000, len(name) + 1), name.encode() + b"\0")
                targets = [self.dword(table + i * 4) for i in range(entries)]
                self.assertTrue(all(execute <= t < end for t in targets))
                self.assertEqual(self.read(phase_map, len(map_bytes)), map_bytes)

    def test_body_hashes(self):
        for (start, end), digest in HASHES.items():
            with self.subTest(start=hex(start)):
                self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)

    def test_recovered_helpers_and_constants(self):
        for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
            self.assertEqual(self.dword(table + 0x6CC), 0x4F4B90)
            self.assertEqual(self.dword(table + 0x980), 0x5816F0)
        self.assertEqual(self.dword(0x5BF058 + 0xC), 0x56C7A0)
        self.assertEqual(self.dword(0x5BF058 + 0x10), 0x56C6A0)
        nip = self.body(0x4F4B90, 0x4F4C0E)
        self.assertIn(("mov", "byte ptr [esi + 0x4b6c], 0"), nip)
        self.assertIn(("add", "eax, 0x4d"), nip)
        self.assertEqual([op for name, op in nip if name == "call"], ["dword ptr [edx + 4]", "dword ptr [edx + 0x84]", "0x4d32f0"])
        self.assertEqual(struct.unpack("<d", self.read(0x5AA920, 8))[0], 0.4)
        self.assertEqual([op for name, op in self.body(0x56C7A0, 0x56C9EF) if name == "call" and op.startswith("0x49")], ["0x490730"] * 4)
        names = [self.read(a, 16).split(b"\0")[0] for a in (0x65129C, 0x64A71C, 0x640B10, 0x648A40)]
        self.assertEqual(names, [b"Stick", b"Bone", b".toy", b"\\Resource\\Toyz\\"])
        crawl = self.body(0x5614A0, 0x56190C)
        self.assertEqual([op for name, op in crawl if name == "call" and op in ("0x469c90", "0x469b20", "0x469cd0", "0x490760")],
                         ["0x469c90", "0x490760", "0x490760", "0x469b20", "0x490760", "0x469b20", "0x469cd0", "0x469cd0"])


if __name__ == "__main__":
    unittest.main()
