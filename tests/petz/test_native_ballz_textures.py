"""Read-only native texture ownership evidence; never execute original code."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for native evidence")
class NativeBallzTextureTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != (
            "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        ):
            raise AssertionError("Texture evidence requires the verified executable")

    def read(self, address, count):
        offset = self.pe.rva_offset(address - 0x400000, count)
        return self.pe.data[offset:offset + count]

    def test_native_complete_texture_and_vector_bodies(self):
        for start, end, digest in (
            (0x454120, 0x4542D8, "a959c2b23848f344d12439e9dc0a6d88769bf476e5b814a51561a23ee9990b9b"),
            (0x42E010, 0x42E0A4, "78139049acbee9bf10d5c2f9a59f790b3f59d450ebdcc2112cae8818cac2810b"),
            (0x42C620, 0x42C651, "b0712c793d058f1791bd9c457c92efb52bcf25e11e8bf532e56e381aaa6e3834"),
            (0x42C660, 0x42C691, "d8383026480eb17ede73b726ac9c6e72c85ceec2c60a06bfed07a242e7388a1d"),
            (0x42B4F0, 0x42B566, "b162c3d0741454f2231258511bdb3278f1acfa1a392d46a4fb47a18c129eb340"),
            (0x4920F0, 0x4921F4, "d04a957a4b7d0f502b81294a36e577d3d707622b3ee1b0231d860682718db8a4"),
            (0x492200, 0x4922D5, "0390f3c9d4887d98e7260473ac86420e205aa4524224c127cf59b88b68df267e"),
            (0x4920D0, 0x4920EE, "6ac3f914972de04b938d109e8689f3cce12b9e5e1eeee081a7791caf14bd8193"),
            (0x4927D0, 0x49286F, "11bf6bc2ea4710cfdce13020d532402843d91ecd7e581b4eefc99752fce9d6b6"),
            (0x45B3A0, 0x45B3B9, "c5377531f96be0416b813ca5eabe4c8be2a0c43c20b6074d6a0e1fae76075a33"),
            (0x439350, 0x439357, "4e7225d4e5c7c35b7c024d8924cfe790dd2799c3f03a3262f4465c6219c8d7e9"),
        ):
            with self.subTest(start=hex(start)):
                self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)

    def test_native_calls_deep_copy_and_deleting_wrappers_not_pointer_assignment(self):
        for site, target in (
            (0x45414C, 0x42E0B0), (0x454154, 0x42E010),
            (0x45416E, 0x42C620), (0x454183, 0x42C660),
            (0x4541C6, 0x42B4F0), (0x454277, 0x45B3A0),
            (0x4542B1, 0x42B4F0), (0x42E05A, 0x42B4F0),
            (0x42B529, 0x463FF0), (0x42B546, 0x4920F0),
            (0x4920D3, 0x492200), (0x4920E0, 0x463FE0),
            (0x595494, 0x463FE0),
        ):
            with self.subTest(site=hex(site)):
                self.assertEqual(self.read(site, 1), b"\xe8")
                delta, = struct.unpack("<i", self.read(site + 1, 4))
                self.assertEqual(site + 5 + delta, target)
        self.assertEqual(struct.unpack("<3I", self.read(0x5AB550, 12)),
                         (0x4920D0, 0x492410, 0x492560))
        self.assertEqual(struct.unpack("<4I", self.read(0x5AB574, 16)),
                         (0x406470, 0x403300, 0x492990, 0x4098F0))

    def test_native_prefix_copy_and_clothing_exclusions(self):
        for site, encoded in (
            (0x49212F, "b948000000f3a5"),
            (0x492166, "898524010000"), (0x49216C, "8b9b34010000"),
            (0x4921B0, "ff430c"),
            (0x45413A, "8b700c"), (0x45413D, "8b4808"),
            (0x45419F, "8b8884010000"),
            (0x4541A7, "8b840bdc080000"),
            (0x4541F8, "8a442418"), (0x45421F, "8a8c3be9780000"),
            (0x454239, "83f913"), (0x45423E, "83f914"),
            (0x45424D, "8a4c3818"), (0x454262, "8a901c010000"),
            (0x45426C, "8b9020010000"), (0x454285, "8b88d0080000"),
        ):
            expected = bytes.fromhex(encoded)
            with self.subTest(site=hex(site)):
                self.assertEqual(self.read(site, len(expected)), expected)

    def test_native_constructor_and_destructor_unwind_tables(self):
        for info, expected in (
            (0x5DB218, (0xFFFFFFFF, 0x597610, 0, 0x597618)),
            (0x5DB248, (0xFFFFFFFF, 0x597630, 0, 0x597638, 0, 0x597646)),
            (0x5D88D0, (0xFFFFFFFF, 0x595490)),
        ):
            table, = struct.unpack("<I", self.read(info + 8, 4))
            self.assertEqual(struct.unpack("<" + "I" * len(expected), self.read(table, 4 * len(expected))),
                             expected)


if __name__ == "__main__":
    unittest.main()
