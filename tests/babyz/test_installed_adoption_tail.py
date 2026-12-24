"""Compare the newborn association and final PetzInfo fields with the stock executable."""
import os
from pathlib import Path
import unittest

from server.petz.assets import PeFile

GAME_DIR = os.getenv("BABYZ_GAME_DIR")
INSTALLATION = "Set BABYZ_GAME_DIR to compare newborn associations with the Babyz installation."


@unittest.skipUnless(GAME_DIR, INSTALLATION)
class InstalledAdoptionTailTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        path = Path(GAME_DIR) / "Babyz.exe"
        if not path.is_file():
            raise unittest.SkipTest(INSTALLATION)
        cls.exe = PeFile(path)

    def compare(self, instructions):
        for address, code in instructions:
            with self.subTest(address=hex(address)):
                expected = bytes.fromhex(code)
                offset = self.exe.rva_offset(address - 0x400000, len(expected))
                self.assertEqual(self.exe.data[offset:offset + len(expected)], expected)

    def test_self_and_cursor_use_distinct_identifiers_and_the_same_goal(self):
        self.compare((
            # LearnAboutSprite on self and the cursor. IsShelfHere0 can skip the third call.
            (0x584d09, "e8ad080300"), (0x584e35, "8b0da0717c00"), (0x584eb4, "e802070300"),
            (0x584f07, "ff905804000025ff00000085c00f84aa010000"), (0x585080, "e836050300"),
            (0x5b56bb, "6a0068204e0000"), (0x5b56fd, "e8fd150000"),
            # ReinforceAssociation selects the UUID or 16 zeros, then calls GetClassID.
            (0x5b6d8f, "ff924003000025ff00000085c0754a"), (0x5b6dc1, "ff501c25ff00000085c0751b"),
            (0x5b6dcd, "6a106a00"), (0x5b6df7, "81c130410000"), (0x5b6e2f, "ff9034020000"),
            # BabySprite's +0x1c returns true. Class -1 survives the separate session ID write.
            (0x6ce760, "20e9670010984100"), (0x67e927, "b001"), (0x6ce978, "d0de4500"),
            (0x45deda, "e898221e00"), (0x640181, "668b800c3e0000"),
            (0x63f197, "66c7800c3e0000ffff"), (0x63ffa0, "668b02668981103e0000"),
            # CursorSprite's +0x1c and +0x20 return false. Its class is 100.
            (0x6d0368, "1098410010984100"), (0x419817, "32c0"), (0x6d0580, "30ae4100"), (0x41ae37, "66b86400"),
            # The two index lists take the current strength count. A strength and time follow.
            (0x5b704c, "8b5128"), (0x5b7103, "8b5128"), (0x5b72fa, "8b4d1c89086a00ff151c846c00"),
            (0x5b667d, "c7420400000000"), (0x5ba743, "8b4840"),
        ))

    def test_empty_text_and_comment_are_followed_by_the_dependent_flag_and_three_empty_lists(self):
        self.compare((
            (0x601975, "6a096808186d00"), (0x6d1808, "70666d616769633300"), (0x58f514, "c7802454090000000000"),
            (0x5dc5c7, "837908007e45"), (0x5dc632, "6a00ff151c846c00"), (0x5dc725, "e840feffff6a04"),
            (0x5fc01b, "c7410400000000"), (0x5fc1d4, "c7400c00000000"),
            # rand2(100000, 999999), then the two time calls and cleared byte.
            (0x58f46f, "683f420f0068a0860100e8e79cf6ff"), (0x4f9187, "ff152c846c00c1f80299f7fe035508"),
            (0x58f487, "8981f0530900"), (0x5850c6, "ff151c846c00"), (0x5850f3, "8981f8530900"),
            (0x5850fb, "ff151c846c00"), (0x585128, "898af4530900"), (0x58f4f5, "c680fc53090000"),
            # StreamOut emits the 13 bytes without padding. Each list has 24-byte elements.
            (0x601aa8, "81c1f0530900"), (0x601abd, "81c2f4530900"), (0x601ad2, "05f8530900"), (0x601ae6, "81c1fc530900"),
            (0x5fc0ba, "c7410400000000"), (0x5fc10d, "c7410400000000"), (0x5fc160, "c7410400000000"),
            (0x601b31, "6a18"), (0x601b8b, "6a18"), (0x601be5, "6a18"),
        ))
