import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeGoalDigUpFilterTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_dig_up_filter(self):
  self.assertEqual(hashlib.sha256(self.read(0x53bad0,1242)).hexdigest(),'627aa7cd4bb6899cce0d968cd2a199704a0215e32f0235f646765a80f5475248')
  self.assertEqual(struct.unpack('<I',self.read(0x5be290+12,4))[0],0x53bad0)
  self.assertEqual(self.read(0x650de0,12),b'digUpSprite\0')
