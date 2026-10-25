import hashlib
import os
from pathlib import Path
import struct
import unittest

import pefile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'original executable required')
class CasePetAdmissionEvidence(unittest.TestCase):
    def test_complete_admission_body_and_case_dispatch(self):
        exe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
        read = lambda address, size: exe.get_data(address - 0x400000, size)
        self.assertEqual(hashlib.sha256(read(0x4e37b0, 0x565)).hexdigest(),
                         '2f38ab1bbf44912b859a7d1d7c2aa9580e75b9b353d88ce88c2f017214d7f90d')
        self.assertEqual(struct.unpack('<I', read(0x5ba5c8 + 0x2dc, 4))[0], 0x4e37b0)
