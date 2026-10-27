"""Read-only original-byte evidence for Plans 49, 70, 106 and 76 and their Pet helpers."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile

PLANS = {
    # id: (descriptor, execute, end, name, body sha256)
    49: (0x5BED58, 0x55EF50, 0x55F48C, b"lureMouse", "0a629779fed0c30fcb907c0399387660ac843508f3f4ad7b7425defb3734c5ce"),
    70: (0x5BEEA8, 0x5650C0, 0x5655B0, b"putToBed", "1b9bbe646d75f75ca10e03137a9c4c7a96b7c2bd30ef47b66171e99516db30d4"),
    106: (0x5BF080, 0x56D060, 0x56D440, b"tugOnSprite", "38ed83d6a6c529a2fa24379635aea10996ea48c75d9b236bc66131777b9f386d"),
    76: (0x5BEF08, 0x566860, 0x566BFC, b"runAwayFromSprite", "405502114b461c421e3f813a3fd138b40eb8530748ff7d74bc1e63b7dfcba8ef"),
}
HELPERS = {
    # Pet slot: (body, end, sha256)
    0x934: (0x57FB30, 0x57FC11, "d59a1d52fee0c0269279cef8a64e6822677d34aeaa202fcad900d9f6c49bb15a"),
    0x93C: (0x57FC20, 0x57FCD0, "a5948fed39836933776a1f4a04c2c8303893f3b7900375306d9d0ee9e5aa221c"),
    0x938: (0x57FCE0, 0x57FE02, "b80e809b97ab24cccde6c1c81539632f3632de8260e031f90de7bd1edc4016c8"),
    0x40C: (0x4B8AD0, 0x4B8B3F, "5748ccd4141e7e6d231d60958eec2b091899e52f517ad47a603dfa221ac8a161"),
    0x71C: (0x4F5870, 0x4F58DD, "bf8aca97dedf23971e5ec846d845ba97fa34ee90f740a8585fa5b3aebd97772d"),
}


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original batch-I plan evidence")
class NativePlanBatchIEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Batch-I plan evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def dword(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def body(self, start, end):
        return [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(start, end - start), start)]

    def test_descriptors_names_and_bodies(self):
        for plan, (table, execute, end, name, digest) in PLANS.items():
            with self.subTest(plan=plan):
                self.assertEqual(self.dword(table + 4), execute)
                self.assertEqual(self.read(self.dword(0x651088 + (plan + 1) * 4), len(name) + 1), name + b"\x00")
                self.assertEqual(sha256(self.read(execute, end - execute)).hexdigest(), digest)

    def test_phase_maps(self):
        self.assertEqual(list(self.read(0x5655E4, 27)), [0, 1, 12, 12, 2, 3, 12, 4, 5, 12, 12, 12, 6, 12, 12, 12, 7, 12, 12, 12, 8, 12, 12, 12, 9, 10, 11])
        tug = list(self.read(0x56D474, 57))
        self.assertEqual({p: tug[p] for p in (0, 4, 5, 6, 8, 12, 44, 48, 51, 52, 53, 54, 56)},
                         {0: 0, 4: 1, 5: 2, 6: 3, 8: 4, 12: 5, 44: 6, 48: 7, 51: 8, 52: 9, 53: 10, 54: 11, 56: 5})
        lure = list(self.read(0x55F4D8, 65))
        self.assertEqual(lure[5], lure[9])
        self.assertEqual(lure[9], lure[13])
        self.assertEqual(self.dword(0x566BFC + 10 * 4), 0x566B97)

    def test_plan_constants(self):
        bed = self.body(0x5650C0, 0x5655B0)
        self.assertIn(("push", "0x4a"), bed)
        self.assertIn(("cmp", "dword ptr [eax + 4], 0x4a"), bed)
        tug = self.body(0x56D060, 0x56D440)
        self.assertIn(("call", "dword ptr [edx + 0x304]"), tug)
        self.assertIn(("cmp", "eax, 0x14"), tug)
        run = self.body(0x566860, 0x566BFC)
        self.assertIn(("push", "0x1dc"), run)
        self.assertIn(("cmp", "edx, 0x46"), run)
        lure = self.body(0x55EF50, 0x55F48C)
        self.assertIn(("cmp", "byte ptr [eax + 0x3ef], bl"), lure)
        self.assertIn(("lea", "ebp, [edi + 0x70]"), lure)

    def test_pet_helpers(self):
        for slot, (start, end, digest) in HELPERS.items():
            with self.subTest(slot=hex(slot)):
                for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
                    self.assertEqual(self.dword(table + slot), start)
                self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)
        self.assertEqual(self.dword(0x5B590C + 0xD0), 0x4AD550)
        self.assertEqual(self.body(0x4AD550, 0x4AD557), [("lea", "eax, [ecx + 0x680]"), ("ret", "")])
        self.assertIn(("push", "0x3d"), self.body(0x4F5870, 0x4F58DD))
        self.assertEqual(struct.unpack("<dd", self.read(0x5A89E8, 8) + self.read(0x5A9540, 8)), (0.01, 1.0))


if __name__ == "__main__":
    unittest.main()
