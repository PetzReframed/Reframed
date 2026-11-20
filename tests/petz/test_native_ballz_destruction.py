from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
from server.petz.assets import PeFile

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class NativeBallzDestructionTests(unittest.TestCase):
    def test_complete_ballz_body_wrapper_base_and_unwind_map(self):
        pe = PeFile(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe')
        self.assertEqual(sha256(pe.data).hexdigest(), '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
        def read(a, n):
            at = pe.rva_offset(a - 0x400000, n)
            return pe.data[at:at+n]
        for start, end, digest in [
            (0x453bb0, 0x453bce, 'd2b5fc999d64438837f53453d593817748487dd573360bd9f541f2daf3eb06b8'),
            (0x453bd0, 0x453de3, 'a14d253661df7f2b2fb9abd0add36b8d768914a60c1f9ff9ded550d1f24755f6'),
            (0x452e00, 0x452f8e, '9dafd2067708b10af114020c99bda0624aa5f8992efcaa48b84a012f6b09609b'),
            (0x452bf0, 0x452d05, 'cd64a00288331d82c6b4219f602a040fdd9d0bfd3512d3f4f02351fb8bd00009'),
            (0x595eb0, 0x595f38, 'bae64d1449af72147eec2cc8df64862bd8bdea4e28c55b7b72a0dec55cc9f9d0'),
        ]:
            self.assertEqual(sha256(read(start, end-start)).hexdigest(), digest)
        self.assertEqual(struct.unpack('<I', read(0x5a955c+8, 4))[0], 0x453bb0)
        self.assertEqual(struct.unpack('<III', read(0x5d99f0, 12)), (0x19930520, 9, 0x5d9a10))
        self.assertEqual(list(struct.iter_unpack('<iI', read(0x5d9a10, 72))), [
            (-1, 0x595eb0), (0, 0x595eb8), (1, 0x595ec6), (-1, 0x595ed1),
            (3, 0x595ed9), (3, 0x595f02), (-1, 0x595f0a), (6, 0x595f12), (7, 0x595f20)])
