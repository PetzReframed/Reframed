import os
from hashlib import sha256
from pathlib import Path
import unittest

from server.petz.assets import PeFile


@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class NativeBallGroupMasterEvidence(unittest.TestCase):
    def test_constructor_and_static_budget_match_original_executable(self):
        pe = PeFile(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe')
        self.assertEqual(sha256(pe.data).hexdigest(),
                         '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
        for start, end, digest in [
            (0x451640, 0x451683, '5e9453ad03cdf1b73cbca7182b6e73938d673d6e08fa1a0bc1685464b29ddde1'),
            (0x451690, 0x4516ab, 'b0bd059c65a4fb1310a9235b1603cdc3e0378c74c905dc7ea61e7d39b65f4d18'),
        ]:
            with self.subTest(address=hex(start)):
                offset = pe.rva_offset(start - 0x400000, end - start)
                self.assertEqual(sha256(pe.data[offset:offset + end - start]).hexdigest(), digest)
        offset = pe.rva_offset(0x451690 - 0x400000, 10)
        # push 0x200000; mov ecx,global663150 before the constructor call.
        self.assertEqual(pe.data[offset:offset + 10], bytes.fromhex('6800002000b950316600'))
