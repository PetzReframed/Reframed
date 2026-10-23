import hashlib
import os
import struct
import unittest
from pathlib import Path

import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class NativePetPreferredPlayTargetTests(unittest.TestCase):
    def test_full_body_and_pet_dispatch(self):
        image = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        self.assertEqual(hashlib.sha256(image.get_data(0x1755c0, 270)).hexdigest(),
                         '369cd0c6604beac2b60b24fa96e11f16f66c52fa8899fbea5e9ecbf5545e7322')
        for table in (0x5b7e28, 0x5b88c0, 0x5b92d8):
            self.assertEqual(struct.unpack('<I', image.get_data(table + 0x768 - 0x400000, 4))[0], 0x5755c0)
