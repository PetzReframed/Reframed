"""Read-only native codec4376e0 and palette464c00 byte evidence."""

from hashlib import sha256
import os
from pathlib import Path
import unittest

from capstone import Cs, CS_ARCH_X86, CS_MODE_32

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for native evidence")
class NativeTextureCodecTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != (
            "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        ):
            raise AssertionError("Codec evidence requires the verified executable")

    def read(self, address, count):
        offset = self.pe.rva_offset(address - 0x400000, count)
        return self.pe.data[offset:offset + count]

    def test_complete_routine_hashes(self):
        for start, end, digest in (
            (0x4376E0, 0x437D15, "79171cf90979663ef64e88b59ea4b75ad218298bc0d5dde9061bea5ef80a9155"),
            (0x437D20, 0x438429, "8e05bdc8148273db947091b8bfdba7d1f777f07d1cdca15f57135b0d25c69be5"),
            (0x43A180, 0x43A20D, "b2a6fc4b66628f7a8787ab59d47d1e0df34e817295acb0284d3785d46f84b73b"),
            (0x464C00, 0x464EA8, "186baa083b14bbb142229ec6a9684a7c6b6a993d41eb269f052664133c2ca38c"),
        ):
            with self.subTest(start=hex(start)):
                self.assertEqual(sha256(self.read(start, end - start)).hexdigest(), digest)

    def test_header_copy_palette_lookup_sentinel_and_error(self):
        for address, encoding in (
            (0x43772F, "8d700eb90a0000008d7c244cf3a5"),
            (0x437982, "a10c5666000bcf428a0c01884aff"),
            (0x437A31, "8a8e88336600"),
            (0x437AAD, "88540802"),
            (0x437CDA, "c705c096660009000000"),
            (0x438065, "8b3883c00481e7ffffff004e8978fc"),
            (0x4380A0, "668120ff7f83c0024e"),
            (0x464D28, "3bc17d0c"),
            (0x464D40, "81ffd5306600"),
        ):
            expected = bytes.fromhex(encoding)
            self.assertEqual(self.read(address, len(expected)), expected)
        self.assertEqual(self.read(0x63E1F0, 16), b"(Not 8 bit art)\0")

    def test_surface_publication_calls_and_no_flip(self):
        instructions = list(Cs(CS_ARCH_X86, CS_MODE_32).disasm(self.read(0x4376E0, 0x635), 0x4376E0))
        calls = [(i.address, i.op_str) for i in instructions if i.mnemonic == "call"]
        self.assertIn((0x437BD4, "0x43a180"), calls)
        self.assertIn((0x437C84, "0x43a180"), calls)
        self.assertNotIn("0x439de0", [target for _, target in calls])
        self.assertEqual(self.read(0x437C2D, 3), bytes.fromhex("8b4c24"))


if __name__ == "__main__":
    unittest.main()
