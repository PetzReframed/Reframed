from hashlib import sha256
import os
from pathlib import Path
import struct
import unittest
from server.petz.assets import PeFile

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class NativePettingStateDispatchTests(unittest.TestCase):
    def test_state_descriptors_and_character_eye_gaze_methods(self):
        pe=PeFile(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe')
        self.assertEqual(sha256(pe.data).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
        def read(a,n):
            off=pe.rva_offset(a-0x400000,n)
            return pe.data[off:off+n]
        for table,execute in [(0x5b9cb0,0x4d4320),(0x5b9cc8,0x4d5300),(0x5b9cd8,0x4d5600),(0x5b9ce8,0x4d5750)]:
            self.assertEqual(struct.unpack('<I',read(table+4,4))[0],execute)
        for slot,body in [(0x3ac,0x4b7480),(0x3b0,0x4b7420),(0x3b8,0x4b74d0),(0x3bc,0x4b7510),(0x3c0,0x4b7530),(0x3cc,0x4b75d0)]:
            self.assertEqual(struct.unpack('<I',read(0x5b7e28+slot,4))[0],body)
        for table in (0x5b7e28,0x5b88c0,0x5b92d8):
            for slot,body in ((0x410,0x4b8b40),(0x414,0x4b8ca0),(0x41c,0x4b8d20)):
                self.assertEqual(struct.unpack('<I',read(table+slot,4))[0],body)
        self.assertEqual(read(0x4b8d20,3),b'\xc2\x0c\x00')
        self.assertEqual(read(0x4d4a55,6),bytes.fromhex('ff9718030000'))
        for table in (0x5b7e28,0x5b88c0,0x5b92d8):
            self.assertEqual(struct.unpack('<I',read(table+0x318,4))[0],0x4b5130)
        self.assertEqual(sha256(read(0x4b7480,0x170)).hexdigest(),'9ed112a04310aa335d7ad70820c480e8c7638379c476ba103ed7583e19276bca')
        self.assertEqual(sha256(read(0x4b75d0,0x39)).hexdigest(),'75db865e2bd4326954dfe29f1eb07aa1a01400122df398fa077134d6424a6bdd')
