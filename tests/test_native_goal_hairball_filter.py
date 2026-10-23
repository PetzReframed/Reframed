import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeGoalHairballFilterTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_filter_and_original_name(self):
  self.assertEqual(hashlib.sha256(self.read(0x53fe90,837)).hexdigest(),'9ab8f5bd70ccba841ec8714fc3ba1365d8e16b2da86f1093c37ffae8ce37eeda')
  self.assertEqual(struct.unpack('<I',self.read(0x5be4fc+12,4))[0],0x53fe90)
  self.assertEqual(self.read(6607388,9),b'hairball\x00')
  self.assertEqual(struct.unpack('<d',self.read(0x5abc50,8))[0],3.0)
