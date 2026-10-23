import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeGoalChaseFilterTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_chase_filter(self):
  self.assertEqual(hashlib.sha256(self.read(0x539f10,1292)).hexdigest(),'f630f1f440e0f8409c2b2bb4c895b1d13f6e8eebbcc5d2391eb3d3ef1095058e')
  self.assertEqual(struct.unpack('<I',self.read(0x5be330+12,4))[0],0x539f10)
  self.assertEqual(struct.unpack('<d',self.read(0x5aa3a8,8))[0],10)
