import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeGoalTossFilterTests(unittest.TestCase):
 def test_complete_filter_and_source_name(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x54f2e0,1432)).hexdigest(),'84da4b2cfe875817c7e7e9dd7a51bb536d52b809b03a12b225e3754fa2ae1625')
  self.assertEqual(struct.unpack('<I',read(0x5be9c0+12,4))[0],0x54f2e0)
  self.assertEqual(read(6606520,18),b'tossSpriteWithPet\0')
  self.assertEqual(struct.unpack('<d',read(0x5aa3a8,8))[0],10.0)
