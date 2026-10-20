"""Read-only evidence for native unique-ID screening, snapshot and search."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for native ID evidence")
class NativeAlpoIdEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("ID evidence requires the verified executable")

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def test_complete_search_snapshot_and_filter_bodies(self):
        for address, size, digest in (
            (0x4AC930, 292, "b033bdc7e80959631e098714c69ca6f21577ec8bbeefda7e3b649041dc0672c7"),
            (0x4C9720, 509, "4116c7013a0b727d8fda7f002f25911721698cc34410bd5eebd6096d6e6757e0"),
            (0x4C9350, 80, "012544cc77422ab9d58e7fc85fead5f4595ec9ec10c817c9f37b567e9f9269e8"),
            (0x4EFA00, 86, "9ff2b825a8bbdc93eccca15c4832166a680fe9e3730a312a362feacb1429a75c"),
            (0x4ACBF0, 35, "a0cd709258c2765ab5b4019bbd4d0f2f7182a5d450c4791ada2d9b63f9f94e6c"),
            (0x40D200, 5, "96bb05a9b4b1029fe7f666a311c7c16bed4d239a715c81b90e12ebf3a7657c4d"),
            (0x420C90, 7, "6b6fc71d6eceabc3724ce85d4d99066dd8d0dec5a6bc744c7218c95ab71feca4"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)

    def test_screening_uses_real_known_virtuals(self):
        for table in (0x5B5510, 0x5B7648, 0x5B7E28):
            self.assertEqual(struct.unpack("<I", self.read(table + 0x68, 4))[0], 0x420C90)
        self.assertEqual(struct.unpack("<I", self.read(0x5A79B8 + 0xC, 4))[0], 0x4C9350)
        self.assertEqual(struct.unpack("<I", self.read(0x5A79B8 + 0x14, 4))[0], 0x40D200)

    def test_reserved_stride_word_comparison_and_word_return(self):
        self.assertEqual(self.read(0x4ACA17, 6), bytes.fromhex("81c130040000"))
        self.assertEqual(self.read(0x4ACA0E, 3), bytes.fromhex("663b31"))
        self.assertEqual(self.read(0x4ACA42, 3), bytes.fromhex("668bc6"))
