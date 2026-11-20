from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
from server.petz.assets import PeFile

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'requires original executable')
class NativeBannerUpdateTests(unittest.TestCase):
    def test_complete_update_fit_and_canonical_child_slots(self):
        pe=PeFile(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe')
        self.assertEqual(sha256(pe.data).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
        def read(a,n):
            at=pe.rva_offset(a-0x400000,n)
            return pe.data[at:at+n]
        for a,n,digest in [(0x4b4660,0x109,'edf34f3d019e57e0858a27e4dec62aadb5ae013a7e7a92970f0f694f3abfca70'),(0x4b48f0,0x1e2,'8cd14b84ef52dda0a962c2fb89591b4d33b2bc00273e9c78176ca274808c0444')]:
            self.assertEqual(sha256(read(a,n)).hexdigest(),digest)
        self.assertEqual(read(0x63ac30,11),b'Fullscreen\0')
        self.assertEqual(struct.unpack('<I',read(0x5b606c+8,4))[0],0x4b4660)
        for slot,body in [(0x28,0x420c10),(0x2c,0x4a8040),(0x4c,0x4a7d00),(0x160,0x420620),(0x208,0x4a83a0)]:
            self.assertEqual(struct.unpack('<I',read(0x5b60a0+slot,4))[0],body)
