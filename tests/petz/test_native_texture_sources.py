"""Original source-texture/cache evidence; never execute native game code."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for native evidence")
class NativeTextureSourceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != (
            "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        ):
            raise AssertionError("Texture source evidence requires the verified executable")

    def read(self, address, count):
        offset = self.pe.rva_offset(address - 0x400000, count)
        return self.pe.data[offset:offset + count]

    def test_complete_source_cache_and_vector_bodies(self):
        for start, end, digest in (
            (0x491CA0, 0x491F55, "55615b1179f7e164a4154e523079bb02e82247a6d14cf6e85fdfc54bdf16917f"),
            (0x491F80, 0x4920C6, "c2e7b9e93f530980344a0553df3e39546ae50834d291a20a5ed1ca64e5e16d18"),
            (0x492870, 0x4928AB, "85c34cf6af686979ab10cb210b1aadc6f598331a0c2bdead8c2476c3b8099941"),
            (0x4929D0, 0x492ACA, "b6af0dc5c64380a4ab9b27648bf23fbc1f0809222efdf12fbea512a95dae07f0"),
            (0x492AD0, 0x492B1D, "6db502700e22bd395e129da4043b8f5f9f936ed367bfec21e00577fe05fcf345"),
        ):
            with self.subTest(start=hex(start)):
                self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)
        self.assertEqual(struct.unpack("<4I", self.read(0x5AB53C, 16)),
                         (0x406470, 0x403300, 0x4929B0, 0x4098F0))

    def test_original_calls_and_byte_path_stride_rules(self):
        for site, target in (
            (0x49203A, 0x491CA0), (0x491D7F, 0x463FF0),
            (0x491DFE, 0x441980), (0x491ED0, 0x492870),
            (0x491EE9, 0x4929D0), (0x491F0E, 0x492AD0),
            (0x492A2F, 0x492AD0), (0x492AB8, 0x463FE0),
        ):
            self.assertEqual(self.read(site, 1), b"\xe8")
            delta, = struct.unpack("<i", self.read(site + 1, 4))
            self.assertEqual(site + 5 + delta, target)
        for site, encoding in (
            (0x491D02, "ff1550735a00"), (0x491D7A, "6884010000"),
            (0x491FCD, "24fc"), (0x491FE5, "f2ae"),
            (0x491FF8, "f3a5"), (0x491FFF, "f3a4"),
            (0x492082, "ff430c"), (0x492AE9, "f3ab"),
        ):
            expected = bytes.fromhex(encoding)
            self.assertEqual(self.read(site, len(expected)), expected)

    def test_source_constructor_and_cache_allocation_unwinds(self):
        for info, expected in (
            (0x5DB1A0, (0xFFFFFFFF, 0x5975B0, 0, 0x5975BB, 1, 0x5975C3,
                         0xFFFFFFFF, 0x5975D1, 0xFFFFFFFF, 0x5975D9)),
            (0x5DB1E8, (0xFFFFFFFF, 0x5975F0, 0, 0x5975F8)),
        ):
            table, = struct.unpack("<I", self.read(info + 8, 4))
            self.assertEqual(struct.unpack("<" + "I" * len(expected), self.read(table, 4 * len(expected))),
                             expected)
        for site, target in (
            (0x5975BE, 0x453530), (0x5975CC, 0x441A60),
            (0x5975D4, 0x4ACBF0), (0x5975DC, 0x4ACBF0),
            (0x5975F3, 0x439350), (0x597601, 0x4927D0),
        ):
            self.assertEqual(self.read(site, 1), b"\xe9")
            delta, = struct.unpack("<i", self.read(site + 1, 4))
            self.assertEqual(site + 5 + delta, target)


if __name__ == "__main__":
    unittest.main()
