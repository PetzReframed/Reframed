import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeGoalWatchCloudsFilterTests(unittest.TestCase):
 def test_complete_filter_and_source_name(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x550780,885)).hexdigest(),'d01a81ded9a5b5a2ba932a5136470324b632913d35c9be38eef3e3d8de455e2e')
  self.assertEqual(struct.unpack('<I',read(0x5be9fc+12,4))[0],0x550780)
  self.assertEqual(read(6606340,12),b'watchClouds\0')
  self.assertEqual(struct.unpack('<I',read(0x5be9d4+12,4))[0],0x53ccf0)
  self.assertEqual(read(0x53ccf0,5),bytes.fromhex('33c0c22400'))
