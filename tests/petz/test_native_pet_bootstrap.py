"""Read-only evidence for complete InitPetSprite orchestration."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original startup evidence")
class NativePetBootstrapEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Bootstrap evidence requires the verified executable")

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def test_complete_bootstrap_and_scalar_bodies(self):
        for address, size, digest in (
            (0x4D1A50, 3132, "623bc0b73f3a1c0c2f9bf2366821ea21c6ca40784baddfceca104b6646fc88e1"),
            (0x4CF740, 13, "f83cf753e67a68999e32098a55878b33e43f999a59635b13f08d0d0a08284891"),
            (0x4206D0, 18, "d9fa8b44c2be3eae769772ffaf83f5fe7b40aaa7f1631dd168866bf09cab9927"),
            (0x490BC0, 41, "5e9b6a82e28637af7d06d22205b9c6c88baf07bd98567ddcaa1fb1e5a7d8b20c"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)

    def test_actual_stage_and_consumer_virtuals(self):
        for offset, body in (
            (0x1F4, 0x4A6E00), (0x190, 0x4206D0), (0x43C, 0x4D0C10),
            (0x438, 0x4D0A10), (0x440, 0x4D0D60), (0x444, 0x4D0E20),
            (0x448, 0x4D1150), (0x90C, 0x57EA30), (0x8E8, 0x57DB10),
            (0x8F0, 0x57DA00), (0x350, 0x4B5910), (0x4D0, 0x4BC160),
            (0x5A0, 0x52AB70), (0x410, 0x4B8B40), (0x2B8, 0x420B90),
            (0x38, 0x4A80A0), (0x8B8, 0x57D400),
        ):
            self.assertEqual(struct.unpack("<I", self.read(0x5B7E28 + offset, 4))[0], body)

    def test_pregnant_returning_pet_adds_to_live_traits_through_slot_14(self):
        self.assertEqual(sha256(self.read(0x4D233D, 0x7C)).hexdigest(),
                         "d1738170668f845bfdf2fc37bd08161efce08f8ff07d6a631439d09c40ae1e65")
        for address in (0x4D238A, 0x4D23B6):
            self.assertEqual(self.read(address, 3), bytes.fromhex("ff5214"))
        self.assertEqual(struct.unpack("<I", self.read(0x5A95BC + 0x14, 4))[0], 0x45B6A0)
        self.assertEqual(struct.unpack("<I", self.read(0x5A95BC + 0x10, 4))[0], 0x45B590)

    def test_global_request_forwards_to_base_transition_but_base_has_no_request_slot(self):
        for table in (0x5B87D4, 0x5AB4B4):
            self.assertEqual(struct.unpack("<I", self.read(table + 0x14, 4))[0], 0x48FC20)
        self.assertEqual(struct.unpack("<I", self.read(0x5B87D4 + 0x20, 4))[0], 0x4CF740)
        self.assertEqual(struct.unpack("<I", self.read(0x5AB4B4 + 0x20, 4))[0], 0)

    def test_native_debug_caption_and_entrance_chances(self):
        self.assertEqual(self.read(0x649B24, 17), b"Biorhythm Sliders")
        for address, expected in (
            (0x4D23F4, "6a32"), (0x4D2431, "6a5f"), (0x4D2463, "6a32"),
            (0x4D2513, "6a636a5f"), (0x4D2664, "6a0e"),
        ):
            self.assertEqual(self.read(address, len(bytes.fromhex(expected))), bytes.fromhex(expected))
