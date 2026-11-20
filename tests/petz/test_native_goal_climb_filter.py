import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeGoalClimbFilterTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_climb_filter(self):
  self.assertEqual(hashlib.sha256(self.read(0x53ae60,818)).hexdigest(),'b43d89df539dcc7512d42d66f1674c35afb28ff00a5055fec8afbffb68d83f94')
  self.assertEqual(struct.unpack('<I',self.read(0x5be2f4+12,4))[0],0x53ae60)
