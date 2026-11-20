import hashlib
import os
from pathlib import Path
import struct
import unittest

import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'original executable required')
class MouseAreaExitEvidence(unittest.TestCase):
    def test_complete_body_and_canonical_mouse_virtuals(self):
        exe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        read = lambda address, size: exe.get_data(address - 0x400000, size)
        for address, size, digest in [
            (0x4cc3a0, 127, '3daebb71905fc532b7c5f30e52e79172e0911889afca45688fe085b14c2f8963'),
            (0x480a60, 8, 'bf8fca0f30a8cd53bf3e01bec2da249570def9a1e8753220c404c9bf92afef62'),
            (0x480650, 61, 'cbe16e56fbe9e8178c97a5b5c8cd712205435724892de3b1600070506fb16d7a'),
            (0x469be0, 45, '0c853ac1fb383443400a4432bc4749037d2834f47353ec47befe140366a2dc93'),
        ]:
            self.assertEqual(hashlib.sha256(read(address, size)).hexdigest(), digest)
        for slot, target in [(0x468, 0x4cc3a0), (0x84, 0x47e820), (0xbc, 0x480a60),
                             (0xb4, 0x480650), (0xdc, 0x481a40)]:
            self.assertEqual(struct.unpack('<I', read(0x5b7124 + slot, 4))[0], target)
