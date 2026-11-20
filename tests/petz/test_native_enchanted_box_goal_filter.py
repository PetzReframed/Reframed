"""Read-only original-byte evidence for the MusicBox goal filter (Enchanted Box.toy goal +c)."""

from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest

import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR for original Enchanted Box evidence")
class NativeEnchantedBoxGoalFilterEvidenceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(os.environ["PETZ_GAME_DIR"])
        cls.toy = pefile.PE(str(root / "Resource" / "Toyz" / "Enchanted Box.toy"))
        cls.exe = pefile.PE(str(root / "Petz 5.exe"))

    def test_goal_descriptor_filter_body_and_imports(self):
        base = self.toy.OPTIONAL_HEADER.ImageBase
        self.assertEqual(struct.unpack("<I", self.toy.get_data(0x68DC + 0xC, 4))[0] - base, 0x2610)
        self.assertEqual(sha256(self.toy.get_data(0x2610, 0x2A3A - 0x2610)).hexdigest(), "2a78caba5250a0d2f41cdab84bffbed1bfa680f76d86024bf0f6672de6e3b923")
        exports = {e.ordinal: (e.address + 0x400000, e.name) for e in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
        self.assertEqual(exports[4406], (0x51C0A0, b"?GetGoalFromHistory@GoalManager@@QAE_NHAAVXTimestamp@@@Z"))
        self.assertEqual(exports[5505][0], 0x530B00)
        self.assertEqual(exports[113][0], 0x4BE0F0)


if __name__ == "__main__":
    unittest.main()
