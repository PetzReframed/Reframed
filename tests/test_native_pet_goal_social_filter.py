import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativePetGoalSocialFilterTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_social_filter_and_data_value(self):
  self.assertEqual(hashlib.sha256(self.read(5576784,1299)).hexdigest(),'ae4ae7b9c8b5ebdba77e34b4acc30b32a2801d8346c2bedf14417a124fc9cd11')
  self.assertEqual(hashlib.sha256(self.read(4972784,57)).hexdigest(),'220839161606fe59d99baaabc1f4b41fa0ee8234f1a4b66caf1e7603177a4a97')
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack("<I",self.read(table+0x810,4))[0],0x551850)
