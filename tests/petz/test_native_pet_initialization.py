"""Read-only original initialization, state-machine and destructor evidence."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original initialization evidence")
class NativePetInitializationEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Initialization evidence requires the verified executable")

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def test_complete_initialization_and_helper_bodies(self):
        for address, size, digest in (
            (0x4D0800, 518, "6a896c3ac4afcb9d90bb4d10f581d29d4fed5d8173fb1670fd07e40b5b0aa842"),
            (0x576C10, 192, "b83335c19cf3c06a4b740f2291302faa7b9eaad67d2a8dab83f54b49ac2158c6"),
            (0x4EAA20, 40, "7ebbbfd57d0e3864bc67d99d5e9d2377f47c82765f68322860ca6b73eb0646f8"),
            (0x48FB80, 40, "6999dae16eb00e071ab086ee309969456a00ebd07b77566ee99e03ee80d286b7"),
            (0x4D0C46, 37, "0a071a2a14a8bfffcd70b63a9cd91edb9657c5403194cd2c96e246f0d7771e4e"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)

    def test_global_state_machine_is_not_a_trait_manager(self):
        for table in (0x5AB4B4, 0x5B87D4):
            self.assertEqual(struct.unpack("<I", self.read(table + 4, 4))[0], 0x559CD0)
            self.assertEqual(struct.unpack("<I", self.read(table + 0x10, 4))[0], 0x48FD00)
        self.assertEqual(self.read(0x559CD0, 3), bytes.fromhex("c20800"))
        self.assertEqual(self.read(0x4D0C6F, 6), bytes.fromhex("898e483d0000"))

    def test_internal_receiver_is_pet_plus_3e04_and_byte_normalization_is_equality(self):
        self.assertEqual(self.read(0x4CF832, 6), bytes.fromhex("8dbe043e0000"))
        self.assertEqual(self.read(0x4CF950, 7), bytes.fromhex("8bcfe8a90e0000"))
        self.assertEqual(self.read(0x4D081B, 20), bytes.fromhex(
            "8a4e106a0a80f9018d4e480f94c083cdff884610"))
