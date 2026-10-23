import hashlib
import os
import unittest
from pathlib import Path

import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR")
class GoalManagerSelectionEvidence(unittest.TestCase):
    def test_complete_weighted_selection_and_actual_manager_slot(self):
        image = pefile.PE(str(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe"))
        self.assertEqual(hashlib.sha256(image.get_data(0x11C910, 610)).hexdigest(),
                         "d8607a2c30e4b799ca9eed5cc88916d27e8da03ae86a297ddae00161bd8cc26e")
        self.assertEqual(image.get_data(0x1BF1EC + 0x48, 4), bytes.fromhex("10c95100"))
        self.assertEqual(hashlib.sha256(image.get_data(0x90BC0, 41)).hexdigest(),
                         "5e9b6a82e28637af7d06d22205b9c6c88baf07bd98567ddcaa1fb1e5a7d8b20c")
