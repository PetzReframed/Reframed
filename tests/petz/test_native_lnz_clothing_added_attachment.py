"""Original executable evidence for added clothing attachment and geometry."""
from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for native evidence")
class NativeLnzClothingAddedAttachmentTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Added clothing evidence requires the verified executable")

    def read(self, address, size):
        at = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[at:at + size]

    def test_complete_attachment_and_geometry_bodies(self):
        for first, last, digest in (
            (0x4286B0, 0x428ADE, "a13240d09765c36861f701ed83fee9b834bd272b90173f1fceb580cbc0b9896b"),
            (0x428AE0, 0x428B11, "b852b815786431900366992f910acac33d8a0573d4c0cbd09d431631c3cd308b"),
            (0x472230, 0x472516, "a8f837b00014836350e6604c8b65b1e7a89a080d81548e5b9f4d0ecc625c2831"),
            (0x472520, 0x472742, "3afa1741bb27f40d5dacc7bc49784e468fc5dccfd65792cf7eb521a9bece10ca"),
            (0x472750, 0x472879, "515a58ab5579697a5227d7f67e54e6203f85d93cc4bcdfa3e125734e398d3604"),
            (0x45B320, 0x45B395, "e9b26e128774a862f1025876c8038d5460785ffe1b145bc30b0f825ff4bb2f34"),
        ):
            with self.subTest(first=hex(first)):
                self.assertEqual(sha256(self.read(first, last - first)).hexdigest(), digest)

    def test_complete_reached_temporary_helpers(self):
        for first, last, digest in (
            (0x42CC00, 0x42CC33, "cd7fa1fc5232cd5686ff7187ac47124d3f981a4cc967c72d976e7542a5c72a25"),
            (0x42CC40, 0x42CC69, "0388b6391190035c17a83fc1eecc41f33ff1a0fddbb26b2ed4ebe7c6dc41a4b9"),
            (0x42CC70, 0x42CCA3, "a2db943a81dff1f8cc65d3648e9c3db0992501f225ade87bdd47f200e3e63646"),
            (0x474D40, 0x474D63, "08431a1b9eb5b0a2db3e909f1faca3f586494d85784903d5ef6bd2e66d789b7c"),
            (0x42D3F0, 0x42D4A4, "d55140de26a8d5e473d9784bb771359a03e1c1c7f88265fab237a68bcf493051"),
            (0x42E0B0, 0x42E0E7, "c12e675e11a3c53f5188939762f1554dfbf615dddfc100a96a14364ef868b2d0"),
            (0x42E2B0, 0x42E327, "65c57fe7af85247928a5aa1df8fa5e329dc1f6623f91e69bc66a1977e984a6b4"),
            (0x406510, 0x40652C, "4ab70c4a36d09cb336842ba1e0dc224e48f6f30fbaf665abb7294f580f883569"),
            (0x482160, 0x48217A, "de71b7856041bdaab81596c11532506815fc3000ea762bcafe04344dcfc18b36"),
        ):
            with self.subTest(first=hex(first)):
                self.assertEqual(sha256(self.read(first, last - first)).hexdigest(), digest)

    def test_call_targets_and_empty_diagnostic(self):
        for address, target in (
            (0x4286EF, 0x463FF0), (0x428741, 0x463FF0),
            (0x42871F, 0x42CC70), (0x428771, 0x42CC00),
            (0x428A8F, 0x472520), (0x428B0B, 0x472750),
            (0x4725CD, 0x472230), (0x4725F8, 0x472880),
            (0x4725FF, 0x46E820), (0x4726EA, 0x472DD0),
            (0x472800, 0x46E820), (0x47228A, 0x4098F0),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(self.read(address, 1), b"\xe8")
                self.assertEqual(address + 5 + struct.unpack("<i", self.read(address + 1, 4))[0], target)
        self.assertEqual(self.read(0x4098F0, 1), b"\xc3")
        self.assertEqual(self.read(0x519180, 3), bytes.fromhex("c20800"))

    def test_unwind_table_and_registration_after_reached_reads(self):
        self.assertEqual(struct.unpack("<3I", self.read(0x5D8750, 12)), (0x19930520, 2, 0x5D8770))
        self.assertEqual(struct.unpack("<4I", self.read(0x5D8770, 16)), (0xFFFFFFFF, 0x595320, 0, 0x595328))
        self.assertEqual(self.read(0x595320, 3), bytes.fromhex("8d4ddc"))
        self.assertEqual(self.read(0x595328, 3), bytes.fromhex("8d4de8"))
        self.assertEqual(self.read(0x428724, 10), bytes.fromhex("8b8318010000897c2438"))
        self.assertEqual(self.read(0x428776, 11), bytes.fromhex("8b93c8000000c644243801"))

    def test_tables_and_native_numeric_constants(self):
        self.assertEqual(sha256(self.read(0x5AAA98, 21 * 8)).hexdigest(), "5f7e15a0fa9097a974fb7aa29577af3503a50b2bf8c6af86e014f1e1aed64aa6")
        self.assertEqual([self.read(0x5AAA9C + i * 8, 1)[0] for i in range(21)],
                         [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1])
        self.assertEqual(struct.unpack("<2d", self.read(0x5A9570, 16)), (0.5, 0.0))


if __name__ == "__main__":
    unittest.main()
