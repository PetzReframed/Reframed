import hashlib
import os
import struct
import unittest
from pathlib import Path

import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class NativeGoalLureMouseFilterTests(unittest.TestCase):
    def test_complete_filter_slot_and_original_type(self):
        raw = (Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe').read_bytes()
        self.assertEqual(hashlib.sha256(raw).hexdigest(),
                         '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
        image = pefile.PE(data=raw)
        read = lambda address, size: image.get_data(address - 0x400000, size)
        self.assertEqual(hashlib.sha256(read(0x5425c0, 1359)).hexdigest(),
                         'ea1f9c9e101bd85af3077ef91ac3aff3b86c10707bb07028ac14647c480ff0ae')
        self.assertEqual(struct.unpack('<I', read(0x5be614 + 12, 4))[0], 0x5425c0)
        self.assertEqual(read(6607212, 10), b'lureMouse\0')
