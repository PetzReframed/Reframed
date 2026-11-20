"""Read-only whole-body original-byte evidence; never execute native code."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original evidence")
class NativeBallzInitializationEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pe = PeFile(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe")
        if sha256(cls.pe.data).hexdigest() != (
            "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab"
        ):
            raise AssertionError("Ballz initialization requires the verified executable")

    def read(self, address, size):
        offset = self.pe.rva_offset(address - 0x400000, size)
        return self.pe.data[offset:offset + size]

    def test_complete_constructor_init_and_reached_bounded_helper_bodies(self):
        for address, end, digest, tail in (
            (0x453920, 0x453BA1, "b83c6abd604c5595195f594ca952d854046b4c64c22c98a7e4661be876bc6a55", "c20400"),
            (0x453E50, 0x453FA0, "0d0af21bb4458bc06e4db9a69665cce8e49436499e782b92132c31d2c268a5a5", "c20c00"),
            (0x452AF0, 0x452BD0, "a1d41583e49a44d13efb0d1d4f63d6341aca808372bf5319e3a46d3bd87bd1a9", "c20800"),
            (0x4760D0, 0x4760D3, "58367ffa2a0179375018fa0f5c26da24391e42ebe0ed8fdda35a21fc7bdc396f", "c3"),
            (0x469940, 0x46995D, "101b65e886830662f30b432d1466cd9ed1ab05aa3a6602730324e7ccbfb04c5c", "c20800"),
            (0x481F90, 0x481FA1, "4210be50542a465e077636554709b37a123ee63ab35e682091aa0b4270354d4c", "c20800"),
            (0x45AC80, 0x45AC99, "66f50239e7eca922033451ce5bfdf4e3e44cdc54514dbac3e5ad6a7f5d93a90d", "c20c00"),
            (0x410400, 0x41040F, "d121555b87159e39f2e3967c22f5e8504cefc669167ef0d99c923421a1541e8b", "c3"),
            (0x454100, 0x454113, "5762a23c17bb9c438979e2a47e8fb73fe030ce57df99a19fc2c9e46a3dfbbe7e", "c3"),
            (0x402080, 0x4020AA, "432cef6e6e896601d640d904aceea20a89b8f6cae3c7d02815479cbf21d9bd63", "c21000"),
            (0x442700, 0x442721, "2f27c274fb40be1d827c84c325d49f3f73790878ba7966174f488479dbf06c01", "c3"),
            (0x45B320, 0x45B395, "e9b26e128774a862f1025876c8038d5460785ffe1b145bc30b0f825ff4bb2f34", "c3"),
            (0x454120, 0x4542D8, "a959c2b23848f344d12439e9dc0a6d88769bf476e5b814a51561a23ee9990b9b", "c20400"),
        ):
            with self.subTest(address=hex(address)):
                body = self.read(address, end - address)
                self.assertEqual(sha256(body).hexdigest(), digest)
                self.assertTrue(body.endswith(bytes.fromhex(tail)))
                following = {0x453FA0: b"\xdd", 0x452BD0: b"\x56"}
                self.assertEqual(self.read(end, 1), following.get(end, b"\x90"))

    def test_calls_cover_base_allocation_noop_vectors_rounding_and_full_init_order(self):
        for address, target in (
            (0x453948, 0x452AF0), (0x45395B, 0x410400),
            (0x452B33, 0x463FF0), (0x452B56, 0x463FF0),
            (0x4539A8, 0x463FF0), (0x4539D3, 0x402080),
            (0x453A2A, 0x469940), (0x453A84, 0x45AC80),
            (0x453AA7, 0x45AC80), (0x453AC9, 0x45AC80),
            (0x453B3B, 0x45B320), (0x453B5B, 0x481F90), (0x453B69, 0x481F90),
            (0x453EB0, 0x4519B0), (0x453EE7, 0x4032E0),
            (0x453F36, 0x4426B0), (0x453F6C, 0x442700),
            (0x453F7D, 0x450BB0), (0x453F84, 0x4542E0),
            (0x453F8B, 0x453FE0), (0x453F94, 0x454120),
        ):
            with self.subTest(address=hex(address)):
                self.assertEqual(self.read(address, 1), b"\xe8")
                displacement, = struct.unpack("<i", self.read(address + 1, 4))
                self.assertEqual(address + 5 + displacement, target)

    def test_reference_head_and_lnZ_virtual_dispatch_tables(self):
        for table, targets in (
            (0x5A955C, (0x4032E0, 0x403300, 0x453BB0)),
            (0x5A954C, (0x4032E0, 0x403300, 0x45B4D0)),
            (0x5AA4AC, (0x406470, 0x403300, 0x474D20)),
        ):
            with self.subTest(table=hex(table)):
                self.assertEqual(struct.unpack("<3I", self.read(table, 12)), targets)
        pins = {
            0x45394D: "8dbe68010000",
            0x453960: "895f0c",
            0x453ED8: "8b8774010000",
            0x453EE1: "898774010000",
            0x453EF3: "8b168dab68010000558bceff5204",
            0x453F01: "8b450c4089450c",
            0x453F1E: "8bcfff5008",
        }
        for address, encoded in pins.items():
            expected = bytes.fromhex(encoded)
            with self.subTest(address=hex(address)):
                self.assertEqual(self.read(address, len(expected)), expected)

    def test_initialization_copies_signed_bhd_sizes_and_publishes_owner_before_load(self):
        pins = {
            0x453E58: "8b430c",
            0x453E61: "898884010000",
            0x453E6C: "8d5314",
            0x453E7B: "8d9318010000",
            0x453F23: "8b8b50010000894d08",
            0x453F4D: "83c026",
            0x453F50: "0fbf308931",
            0x453F55: "8bb350010000",
            0x453F73: "c7838001000050316600",
            0x453F90: "6a00",
        }
        for address, encoded in pins.items():
            expected = bytes.fromhex(encoded)
            with self.subTest(address=hex(address)):
                self.assertEqual(self.read(address, len(expected)), expected)

    def test_fixed_sine_divisor_uses_native_256_unit_turn_not_degrees(self):
        import math

        turn, = struct.unpack("<d", self.read(0x5A9490, 8))
        scale, = struct.unpack("<d", self.read(0x5A7680, 8))
        numerator, = struct.unpack("<d", self.read(0x5A9540, 8))
        self.assertEqual(turn, 2 * math.pi)
        self.assertEqual(scale, 1 / 256)
        self.assertEqual(numerator, 1)
        self.assertEqual(math.floor(numerator / math.sin(7 * turn * scale) + 0.5), 6)
        self.assertEqual(self.read(0x453B00, 12), bytes.fromhex("899e307b00008986189a0000"))

    def test_unlock_clears_pointer_before_global_unlock_and_never_zeroes_backing(self):
        self.assertEqual(self.read(0x44270F, 11), bytes.fromhex("8b4118c741040000000050"))
        self.assertEqual(self.read(0x44271A, 6), bytes.fromhex("ff15ac715a00"))

    def test_zero_source_skips_library_virtual_and_stores_null(self):
        # 453920 forwards its source; base 452af0 compares it with zero EBX.
        self.assertEqual(self.read(0x453938, 4), bytes.fromhex("8b442438"))
        self.assertEqual(self.read(0x453942, 2), bytes.fromhex("5056"))
        self.assertEqual(self.read(0x452B1A, 2), bytes.fromhex("33db"))
        self.assertEqual(self.read(0x452B64, 4), bytes.fromhex("8b4c2420"))
        self.assertEqual(self.read(0x452B6C, 2), bytes.fromhex("3bcb"))
        self.assertEqual(self.read(0x452B7C, 11), bytes.fromhex("74078b11ff5208eb0233c0"))
        self.assertEqual(self.read(0x452B8B, 3), bytes.fromhex("894610"))


if __name__ == "__main__":
    unittest.main()
