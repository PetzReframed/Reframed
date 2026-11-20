import hashlib
import os
import struct
import unittest
from pathlib import Path

import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class PetGoalReadinessEvidence(unittest.TestCase):
    def test_full_bodies_and_all_three_original_pet_tables(self):
        image = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        for start, size, digest in (
            (0x520320, 174, 'f27a7e6e8c2e11aacb538216f71d74692119107eaa5455928117cd7f91598d48'),
            (0x520600, 39, 'a857612d6557c0536ca8d348a57ecffce0125568cce701bb8d35d8332cffcf56'),
        ):
            self.assertEqual(hashlib.sha256(image.get_data(start - 0x400000, size)).hexdigest(), digest)
        for table in (0x5b7e28, 0x5b88c0, 0x5b92d8):
            for slot, body in ((0x7e8, 0x520320), (0x7f8, 0x520600)):
                self.assertEqual(struct.unpack('<I', image.get_data(table - 0x400000 + slot, 4))[0], body)
