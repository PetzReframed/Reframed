import hashlib
import os
import struct
import unittest
from pathlib import Path

import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class EatFilterEvidence(unittest.TestCase):
    def test_complete_body_switch_descriptor_and_weight_constant(self):
        image = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        read = lambda address, size: image.get_data(address - 0x400000, size)
        self.assertEqual(hashlib.sha256(read(0x53c040, 1451)).hexdigest(),
                         'a6a5b6bdf468581ca298ed41dce7d1e25b7129456bceec901b4140c3ac3b3020')
        self.assertEqual(struct.unpack('<I', read(0x5be27c + 12, 4))[0], 0x53c040)
        self.assertEqual(struct.unpack('<d', read(0x5aa3a8, 8))[0], 10.0)
        self.assertEqual([i + 3 for i, value in enumerate(read(0x53c5d8, 19)) if value == 0],
                         [3, 5, 6, 19, 21])
