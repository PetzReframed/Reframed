import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeGoalFierceInfantFilterTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_filter_and_target_slot(self):
  self.assertEqual(hashlib.sha256(self.read(0x53cd50,634)).hexdigest(),'c2d3f8f2a6edbbda6721e185b40ad3fb9061c32fec6aeed1f58b1f7d54e9f4fc')
  self.assertEqual(struct.unpack('<I',self.read(0x5be22c+12,4))[0],0x53cd50)
  self.assertEqual(self.read(0x64d2ac,13),b'fierceInfant\0')
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',self.read(table+0x958,4))[0],0x580a90)
