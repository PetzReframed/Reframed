"""Read-only original-byte evidence for Plans 88, 108, 94, 73 and 28."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import capstone
import pefile


PLANS = {
    "sprayed": (88, 0x5BEFC8, 0x569EB0, 0x56A023, "33afe68b10eceb03f3a904bc151bff1a5285a1c5dc3dbc98936d520043b79c04"),
    "watchClouds": (108, 0x5BF090, 0x56D7E0, 0x56D9A5, "7402cd9443941eb6f7f79c25d2de491a08b05d5ea6415e0bcc4bce82e767d2b4"),
    "suckleSprite": (94, 0x5BF028, 0x56B710, 0x56BB4E, "8694e90ee8298290054e0d693b1c4388c7cc5d83fa69608ff7b1e818d461caa0"),
    "rollOnGround": (73, 0x5BEED8, 0x565AD0, 0x565CA5, "b48adc35f0896caa55b52b47ca3ef3287389c12217378451d4c7d52298104d48"),
    "fierceInfant": (28, 0x5BEA68, 0x559D20, 0x55A30D, "9ca379b27f72f467770ed64a4ed14b6da92b8dc06e7a998ca210795e25311ba2"),
}


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original plan evidence")
class NativePlanBatchBEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        data = (Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe").read_bytes()
        if sha256(data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Plan evidence requires the verified original executable")
        cls.pe = pefile.PE(data=data)
        cls.disassembler = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)

    def read(self, address, size):
        return self.pe.get_data(address - 0x400000, size)

    def dword(self, address):
        return struct.unpack("<I", self.read(address, 4))[0]

    def body(self, start, end):
        return [(i.mnemonic, i.op_str) for i in self.disassembler.disasm(self.read(start, end - start), start)]

    def test_names_tables_and_body_hashes(self):
        for name, (plan, table, start, end, digest) in PLANS.items():
            with self.subTest(name=name):
                self.assertEqual(self.read(self.dword(0x64CC3C + (plan + 1) * 4), len(name) + 1), name.encode() + b"\0")
                self.assertEqual(self.dword(table + 4), start)
                self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)

    def test_phase_maps_and_constants(self):
        self.assertEqual(list(self.read(0x56BB80, 23)), [0, 11, 11, 11, 1, 2, 3, 11, 4, 11, 5, 11, 6, 11, 11, 11, 7, 11, 11, 11, 8, 9, 10])
        self.assertEqual(list(self.read(0x55A358, 59))[:12], [0, 1, 2, 17, 3, 17, 17, 17, 4, 17, 17, 5])
        sprayed = self.body(0x569EB0, 0x56A023)
        self.assertIn(("push", "0x25"), sprayed)
        self.assertIn(("call", "dword ptr [eax + 0x648]"), sprayed)
        clouds = self.body(0x56D7E0, 0x56D9A5)
        for item in (("push", "6"), ("push", "0xc8"), ("push", "0xffffff38"), ("add", "eax, 0x1e"), ("push", "0x1a9")):
            self.assertIn(item, clouds)
        roll = self.body(0x565AD0, 0x565CA5)
        for item in (("push", "8"), ("push", "0x1aa"), ("call", "dword ptr [edx + 0x10]")):
            self.assertIn(item, roll)
        fierce = self.body(0x559D20, 0x55A30D)
        for item in (("push", "0x1b"), ("call", "0x51a460"), ("push", "0x1e9"), ("push", "0x1d1"), ("push", "0x1fe"), ("push", "0x1b0")):
            self.assertIn(item, fierce)

    def test_routed_pet_bodies(self):
        # +304 is sprintf("%d") into a static buffer; +708/+648 retarget +4b10 then states67/64.
        self.assertEqual(self.read(0x63A7A0, 3), b"%d\0")
        for slot, body in ((0x304, 0x56DD20), (0x708, 0x4F5570), (0x648, 0x4F3B40), (0x3C0, 0x4B7530)):
            for table in (0x5B7E28, 0x5B88C0, 0x5B92D8):
                self.assertEqual(self.dword(table + slot), body)
        self.assertIn(("push", "0x43"), self.body(0x4F5570, 0x4F55DB))
        self.assertIn(("push", "0x40"), self.body(0x4F3B40, 0x4F3BB3))


if __name__ == "__main__":
    unittest.main()
