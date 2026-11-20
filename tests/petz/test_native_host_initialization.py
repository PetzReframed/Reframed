"""Read-only evidence for Host initialization, RTTI and OnceOnly options."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for Host evidence")
class NativeHostInitializationEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Host evidence requires the verified executable")

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def words(self, address, count):
        return struct.unpack("<" + "I" * count, self.read(address, 4 * count))

    def test_complete_bodies_and_reused_memory_helpers(self):
        for address, size, digest in (
            (0x4C0790, 323, "02cb0b0c04a1ffd45c3fe383abc971046d432c0cb57ea1180212b142b0869453"),
            (0x4C08E0, 209, "36b0c2ed40304e16811b842aa7ade893ddfdd7c3aabc44f239162298f977cd5e"),
            (0x481F90, 17, "4210be50542a465e077636554709b37a123ee63ab35e682091aa0b4270354d4c"),
            (0x49F220, 40, "e05fe99679e52adbed26a486997a389c82cff1ee10e45e5147f66cd78bd8cf72"),
            (0x48AD00, 30, "091ed9c8065fd0edceed3f65b440a4b468dfbc90429259642f4c276ffe9f07f2"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)

    def test_known_virtuals_share_real_reader_and_empty_setter(self):
        for table in (0x5B6930, 0x5B54DC, 0x5B7614, 0x5B7DF4, 0x5B590C, 0x5B7C54):
            self.assertEqual(self.words(table + 0x18, 2), (0x4C08E0, 0x519180))
        self.assertEqual(self.read(0x519180, 3), bytes.fromhex("c20800"))

    def test_known_rtti_casts_are_not_guessed_from_sprite_kind(self):
        for table in (0x5B6930, 0x5B54DC, 0x5B7614, 0x5B7DF4):
            locator = self.words(table - 4, 1)[0]
            _, offset, _, _, hierarchy = self.words(locator, 5)
            _, _, count, descriptors = self.words(hierarchy, 4)
            bases = [self.words(pointer, 6) for pointer in self.words(descriptors, count)]
            names = [self.read(base[0] + 8, 80).split(b"\0")[0] for base in bases]
            self.assertNotIn(b".?AVArea@@", names)
            self.assertIn(b".?AVHost@@", names)
            if table == 0x5B6930:
                self.assertNotIn(b".?AVAlpoSprite@@", names)
                self.assertEqual(offset, 0)
            else:
                self.assertIn(b".?AVAlpoSprite@@", names)
                self.assertEqual(offset, 0x3430)
                host = bases[names.index(b".?AVHost@@")]
                self.assertEqual(host[2:5], (0x3430, 0xFFFFFFFF, 0))

    def test_original_byte_formats_and_argument_widths(self):
        self.assertEqual(self.read(0x63B758, 3), b"%s\0")
        self.assertEqual(self.read(0x648A38, 6), b"%s %d\0")
        self.assertEqual(self.read(0x5B68E0, 19), b"Host %s's OnceOnly\0")
        self.assertEqual(self.read(0x4C07E9, 7), bytes.fromhex("0fbf8f94360000"))
        self.assertEqual(self.read(0x4C0813, 6), bytes.fromhex("888309010000"))
        self.assertEqual(self.read(0x4C0915, 6), bytes.fromhex("6a006a036a04"))
