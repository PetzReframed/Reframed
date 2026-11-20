"""Read-only evidence for original pet startup and ownership."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original startup evidence")
class NativePetStartupEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab":
            raise AssertionError("Startup evidence requires the verified executable")

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def test_complete_startup_bodies(self):
        for address, size, digest in (
            (0x4D0C10, 254, "32779dc5fc3f2a75d49265b2feb54415b814b598c289157cf179190aef5ea185"),
            (0x4D0D60, 184, "c9fe447b274dde618ba6b605975ec526ebb7f91347672e3d0d338b9256d1e5b5"),
            (0x4D0E20, 814, "79fabafe060cbbf2a6e1e4bdb942d40f0922908cb87b7f61f99cd283d148f549"),
            (0x4CF6E0, 94, "cf1f613351c7255e577ce14267d961e95b4a5379fe78a644b66dde82d1df3b2f"),
            (0x580430, 135, "7ed6c074d044d23b6b5db1494433c78d4e3a579491b96efb13c98bd3216f99fe"),
            (0x420CA0, 13, "ac5cb675e19f82558bbc7aabf4135750bbdc881033db465b5e5a4894d1422cc6"),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(sha256(self.read(address, size)).hexdigest(), digest)

    def test_startup_virtuals_reuse_actual_reset_and_haul_bodies(self):
        for offset, address in ((0x740, 0x4F5A70), (0x744, 0x4F5BA0), (0x748, 0x4F5C40),
                                (0x948, 0x580430), (0x8EC, 0x57D920)):
            self.assertEqual(struct.unpack("<I", self.read(0x5B7E28 + offset, 4))[0], address)

    def test_owner_and_sprite_links_have_identical_concrete_dispatch(self):
        for table in (0x5A94A0, 0x5B57EC, 0x5B6400):
            self.assertEqual(struct.unpack("<4I", self.read(table, 16)),
                             (0x406470, 0x403300, 0x4929B0, 0x4098F0))

    def test_original_resource_identifiers(self):
        for address, expected in ((0x64927C, b"\\PtzFiles\\Cat\\"), (0x64928C, b"\\PtzFiles\\Dog\\"),
                                  (0x649AF4, b"Cat"), (0x649AF8, b"Dog"), (0x6444A0, b"STBL")):
            self.assertEqual(self.read(address, len(expected) + 1), expected + b"\0")
