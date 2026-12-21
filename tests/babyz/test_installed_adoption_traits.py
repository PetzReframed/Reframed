"""Compare the newborn chromosome and attitude instructions in the stock executable."""
import os
from pathlib import Path
import unittest

from server.petz.assets import PeFile

GAME_DIR = os.getenv("BABYZ_GAME_DIR")


@unittest.skipUnless(GAME_DIR, "Set BABYZ_GAME_DIR to compare newborn traits with the Babyz installation.")
class InstalledAdoptionTraitsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path = Path(GAME_DIR) / "Babyz.exe"
        if not path.is_file():
            raise unittest.SkipTest("Set BABYZ_GAME_DIR to compare newborn traits with the Babyz installation.")
        cls.exe = PeFile(path)

    def compare(self, instructions):
        for address, code in instructions:
            with self.subTest(address=hex(address)):
                expected = bytes.fromhex(code)
                offset = self.exe.rva_offset(address - 0x400000, len(expected))
                self.assertEqual(self.exe.data[offset:offset + len(expected)], expected)

    def test_the_baby_skips_the_appearance_branch_and_keeps_the_default_looks_chromosomes(self):
        self.compare((
            # BabySprite's vtable. Both +0x24 and +0x28 return false, so the second
            # test in ConstructGenome skips the entire Linez branch to 0x542b65.
            (0x580d57, "c70144e76c00"), (0x6ce768, "1098410010984100"), (0x419817, "32c08be55dc3"),
            (0x5422ce, "ff522825ff00000085c0751e"), (0x5422e8, "ff522425ff00000085c00f846d080000"),
            # LooksChromosome asks for 25 alleles. Each starts unknown, range zero,
            # with weight 100, mode 1, combine type zero and no mask.
            (0x5e25eb, "6a198b4dfce808ebffff"), (0x5e125e, "e85f050000"),
            (0x5e17f4, "c74204ffffffff"), (0x5e17fe, "c7400800000000"), (0x5e17cc, "c7400c64000000"),
            (0x5e17d6, "c6411001"), (0x5e17dd, "c6421100"), (0x5e17e4, "c6401200"),
        ))

    def test_the_last_four_sprite_rows_retain_their_targets_and_ranges(self):
        self.compare((
            # SpriteChromosome uses masks for rows 0 through 7 and 39 through 41.
            (0x5e241d, "837df0087d406a016a646a018d4ddce828f4ffff"),
            (0x5e2482, "b8270000006bc014"), (0x5e24c2, "b9280000006bc914"), (0x5e2508, "b8290000006bc014"),
            # Row 39 draws 1..7 or 8..24, or uses state zero.
            (0x541bde, "6a0f"), (0x541bfd, "6a32"), (0x541c1c, "6a076a01e84075fbff"),
            (0x541c33, "6a186a08e82975fbff"), (0x541c4a, "6a008d4db4e82ffd0900"),
            (0x541c65, "ba270000006bd214"), (0x541c89, "ba270000006bd214"),
            # Row 40 maps 6 back to zero when adjective 1 is nonzero. Row 41 takes state zero.
            (0x541cad, "6a32"), (0x541ccc, "6a066a01e89074fbff"), (0x541cdb, "837d88067537"),
            (0x541cf1, "ff9238020000f7d81bc040"), (0x541d0f, "7507c7458800000000"),
            (0x541d41, "b9280000006bc914"), (0x541d65, "ba280000006bd214"), (0x541d89, "6a008d4da0e8f0fb0900"),
            (0x541da4, "ba290000006bd214"), (0x541dc8, "ba290000006bd214"),
            # Row 42 gets target 100 and two independent ranges of 25..75.
            (0x541dda, "6a006a016a646a4b6a19e87c73fbff83c408506a64"), (0x541e24, "b82a0000006bc014"),
            (0x541e45, "6a006a016a646a4b6a19e81173fbff83c408506a64"), (0x541e90, "b92a0000006bc914"),
        ))

    def test_stream_order_and_initial_adjustments(self):
        self.compare((
            # Genome writes the first three chromosomes, then the other three.
            (0x5e0d30, "837dfc037d16"), (0x5e0d3d, "8b028b4dfc8b0c88"),
            (0x5e0d5e, "837dfc037d17"), (0x5e0d6b, "8b510c8b45fc8b0c82"),
            # An allele uses two integers, a mask byte, a weight and two type bytes.
            (0x5e1ec2, "6a088b45fc83c004"), (0x5e1ed4, "6a018b4dfc83c112"),
            (0x5e1ee6, "6a048b55fc83c20c"), (0x5e1ef8, "6a018b45fc83c010"), (0x5e1f0a, "6a018b4dfc83c111"),
            # Combine averages numeric ranges and weights, then copies a DataValue with
            # a zero adjustment and rate 60. Those two integers follow the allele.
            (0x5e1d9d, "8b459003458c992bc2d1f88945dc"), (0x5e1dbd, "8b4588034584992bc2d1f88945e0"),
            (0x5e1e29, "8b4d08e834020000"), (0x5e207b, "c7411400000000"), (0x5e2085, "c742183c000000"),
            (0x5e235c, "e85afbffff"), (0x5e2361, "6a048b4dfc83c114"), (0x5e2373, "6a048b55fc83c218"),
        ))
