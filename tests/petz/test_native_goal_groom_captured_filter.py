import hashlib
import os
import struct
import unittest
from pathlib import Path

import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class GroomCapturedEvidence(unittest.TestCase):
    def test_complete_body_and_descriptor(self):
        image = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        self.assertEqual(hashlib.sha256(image.get_data(0x13f930, 628)).hexdigest(),
                         '7778772fbd627fb2fe8dbf1d760ea2b9b0f172dd93891a15abfe66acfe9f2fba')
        self.assertEqual(struct.unpack('<I', image.get_data(0x1be4d4 + 12, 4))[0], 0x53f930)
