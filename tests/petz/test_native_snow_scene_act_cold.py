"""Original ActCold complete bodies, scoring constants and native effect calls."""
import os
import struct
import unittest
from pathlib import Path
from hashlib import sha256
from server.petz.assets import PeFile

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class SnowActColdEvidence(unittest.TestCase):
    def test_complete_original_bodies_tables_and_constants(self):
        pe=PeFile(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Area/Snow Scene.env')
        self.assertEqual(sha256(pe.data).hexdigest(),'3648acbad9c0cf02f4ebc93ca745dd267264668358a227c9cf9988a8210d0d63')
        def read(rva,n):
            offset=pe.rva_offset(rva,n)
            return pe.data[offset:offset+n]
        for start,end,digest in [(16800, 17618, 'd87bd80863018a2800842bf4ff1d42ecf3fd66ea1f4016196a18d763beb54c26'), (17632, 17845, '0f671919ed87d0d349945b7e2708df71d9ebfaf4903cc8e86a2d2ea300f8c1e4')]:
            self.assertEqual(sha256(read(start,end-start)).hexdigest(),digest)
        self.assertEqual(struct.unpack('<II',read(0x8914,8)),(0x100044e0,0x10003380))
        self.assertEqual(struct.unpack('<I',read(0x891c,4))[0],0x100041a0)
        self.assertEqual(struct.unpack('<ddd',read(0x9278,24)),(1.0,0.005,1.1))
        self.assertEqual(struct.unpack('<hh',read(0xb14c,4)),(100,100))
        self.assertIn(bytes.fromhex('ff5018'),read(0x44e0,0xd5))  # energy subtraction
        self.assertIn(bytes.fromhex('ff5214'),read(0x44e0,0xd5))  # biorhythm3 (Sickness) addition
        exe=PeFile(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe')
        self.assertEqual(sha256(exe.data).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
        offset=exe.rva_offset(0xdb2b0,6)
        self.assertEqual(exe.data[offset:offset+6],bytes.fromhex('b81e000000c3'))

if __name__=='__main__':unittest.main()
