import hashlib
import os
from pathlib import Path
import struct
import unittest

import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'original executable required')
class PickupSpriteEvidence(unittest.TestCase):
    def test_complete_state_and_dependent_dispatch(self):
        exe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        read = lambda address, size: exe.get_data(address - 0x400000, size)
        self.assertEqual(hashlib.sha256(read(0x4fcc20, 721)).hexdigest(),
                         'bcdf9da212b4b8116bef316de037176adef59aacd61d630731abf07f35b3cac7')
        self.assertEqual(struct.unpack('<I', read(0x5bdf9c + 4, 4))[0], 0x4fcc20)
        for table in [0x5b7e28, 0x5b88c0, 0x5b92d8]:
            for slot, target in [(0x138, 0x4cfe10), (0x4d4, 0x4fe750), (0x8b8, 0x57d400)]:
                self.assertEqual(struct.unpack('<I', read(table + slot, 4))[0], target)
        self.assertEqual(read(0x4db360, 7), bytes.fromhex('8a81b2bb0500c3'))
