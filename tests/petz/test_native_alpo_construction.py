"""Read-only evidence for AlpoSprite and the reached small constructors."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeAlpoConstructionEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != (
            "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        ):
            raise AssertionError("Alpo construction requires the verified original executable")

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def test_complete_constructor_and_vector_bodies(self):
        for address, size, digest in (
            (0x4A6700, 1135, "7aaa077bd8392be4ac904bab8b779862ea0fef7a5d4940b2f127003f1173f8e0"),
            (0x4C04D0, 266, "60fda590b449f832a829c5b8b140763f96dc8a53fb45814089fa683f0a6f3315"),
            (0x4C8F70, 276, "95c3d336c566d8b6e35e199715c44aca3f496c4bb5f0cf28d37ae3d9020aa194"),
            (0x48D270, 43, "5bccead4b5616385932eed417dbc23018146ff1b01d547088fd0cca79c2c13c0"),
            (0x47B8F0, 32, "be422e5f767571ae2cb1590a8c322d925d2c4179bc092fc62edc15ad6307667d"),
            (0x47B910, 66, "8b3b5c9fb4f4f12d08728e6fc6a2474740176c2ff1cc2b5aa7dccce182bc65ac"),
            (0x48AD00, 30, "091ed9c8065fd0edceed3f65b440a4b468dfbc90429259642f4c276ffe9f07f2"),
            (0x47BAC0, 137, "9984d37fe648fe9b7a725b929540407998229459f435136843a73b0f20956d23"),
            (0x48D360, 196, "70ccf557365fa97587aeb5c6be6dc941ea2eac7c5a1a9dc6dc35a570c9536c2a"),
            (0x47BB50, 1199, "faf0e345745f4588221b41f1b92dacd7cb6a77dbe2cd2c4da98a8e225a115087"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)

    def test_base_calls_and_member_specialization(self):
        pins = {
            0x4A6766: "538bcee8e253fdff8dbe30340000538bcfc744242401000000e84c9d0100",
            0x4A67B4: "536aff8d8e94360000c644242803e8a9270200",
            0x4A68E6: "8dbec43a0000b925000000c6866a36000001c7866c3600000400000066898692360000f3ab",
            0x4A69D2: "8b17688000000089542410c7470808000000e807d6fbff8b",
            0x4A6B13: "6a058bcfc786103c000001000000c686143c000001899e243c0000c6866336000001889e64360000e8804ffdff6a058bcfe81768feff",
            0x4A6B6C: "c20400",
            0x48D421: "c20400",
        }
        for address, hex_bytes in pins.items():
            with self.subTest(address=hex(address)):
                expected = bytes.fromhex(hex_bytes)
                self.assertEqual(self.read(address, len(expected)), expected)

    def test_virtual_bases_share_the_exact_intrusive_head(self):
        root = struct.unpack("<ii", self.read(0x5B5828, 8))
        update = struct.unpack("<ii", self.read(0x5B5820, 8))
        self.assertEqual(root, (-0x130, 0x3B30))
        self.assertEqual(update, (-4, 0x82C))
        self.assertEqual(0x130 + root[1], 0x3C60)
        self.assertEqual(0x3434 + update[1], 0x3C60)
        self.assertEqual(self.read(0x658824, 1), b"\0")

    def test_allocation_and_free_calls_are_not_elided(self):
        for address, target in (
            (0x4C0538, 0x463FF0),
            (0x4A679C, 0x463FF0),
            (0x48D28B, 0x463FF0),
            (0x4A681A, 0x463FF0),
            (0x4A69E4, 0x463FF0),
            (0x47BAD7, 0x463FF0),
            (0x48D3A8, 0x463FF0),
            (0x48AD0C, 0x463FE0),
            (0x47BB38, 0x463FE0),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(self.read(address, 1), b"\xe8")
                displacement, = struct.unpack("<i", self.read(address + 1, 4))
                self.assertEqual(address + 5 + displacement, target)


if __name__ == "__main__":
    unittest.main()
