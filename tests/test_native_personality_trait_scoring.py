import hashlib
import os
import struct
import unittest
from pathlib import Path

import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class PersonalityTraitScoringEvidence(unittest.TestCase):
    def test_complete_body_copies_before_compare_then_destroys(self):
        image = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        read = lambda address, count: image.get_data(address - 0x400000, count)
        self.assertEqual(hashlib.sha256(read(0x530a80, 123)).hexdigest(),
                         '30e3d1ac30c662f181aac4b631d7e8274803b5eda743a7da3c1fba685e965081')
        for site, target in ((0x530ab9, 0x4be180), (0x530acf, 0x4be290),
                             (0x530ae2, 0x4be1e0)):
            self.assertEqual(read(site, 1), b'\xe8')
            self.assertEqual(site + 5 + struct.unpack('<i', read(site + 1, 4))[0], target)
