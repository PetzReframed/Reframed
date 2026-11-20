import hashlib
import os
import unittest
from pathlib import Path

import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR")
class ShellStartupMediaEvidence(unittest.TestCase):
    def test_complete_bitmap_group_label_group_and_owning_string_assignment(self):
        image = pefile.PE(str(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe"))
        for address, size, digest in [
            (0x4D6BF0, 880, "c407deba65b6ceb8ecdc08e5fbee0a0173111a1046255d56df7284725882d18a"),
            (0x4D6F60, 153, "e6b63ae22e0cd0879e50d47aed3d9469a0431159e0c581b0515f73ae68f32fa8"),
            (0x4D70F0, 116, "7a9178d271635fe745b2a5e4fa351dd90d4ebb86893ce4d792387154a62061e8"),
            (0x4911D0, 97, "c30bbb8225c4753c01d29fc4f145d64a2bb04fef61a216ded187cf57c6e91574"),
        ]:
            self.assertEqual(hashlib.sha256(image.get_data(address - 0x400000, size)).hexdigest(), digest)
