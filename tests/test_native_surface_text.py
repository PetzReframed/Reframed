import hashlib
import os
import unittest
from pathlib import Path

import pefile


@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"), "Set PETZ_GAME_DIR")
class SurfaceTextEvidence(unittest.TestCase):
    def test_complete_original_font_fit_draw_and_measure_bodies(self):
        image = pefile.PE(str(Path(os.environ["PETZ_GAME_DIR"]) / "Petz 5.exe"))
        for address, size, digest in [
            (0x43FD00, 158, "1f546f34cd78789707add67863864678ae5e4ed991ea9ba02e87dd511d0e74b6"),
            (0x43FDC0, 440, "71f24906283c8ba11fb36127819ad94b5de67c66552720a646789dc8abe6fde2"),
            (0x440040, 1421, "c05aea94be1f03752150848b5c3c5a7a9e6193a1afd80accf9b03318dcecfb55"),
            (0x4405D0, 293, "ce4a42cf2275b74d073073cf7d39923810c2d2a62c5eb5e746a11e676d4a969d"),
        ]:
            self.assertEqual(hashlib.sha256(image.get_data(address - 0x400000, size)).hexdigest(), digest)
        for address, value in [(0x63B7E8, b"MS Sans Serif\0"), (0x63B7F8, b"SmallFonts\0"), (0x63E620, b"Times New Roman\0"), (0x63E630, b"..\0"), (0x63E634, b"MM..\0"), (0x63B81C, b"MM\0"), (0x63E63C, b"CreateFont\0")]:
            self.assertEqual(image.get_data(address - 0x400000, len(value)), value)

