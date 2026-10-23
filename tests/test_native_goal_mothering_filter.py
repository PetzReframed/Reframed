import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeGoalMotheringFilterTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_filters_and_original_names(self):
  self.assertEqual(hashlib.sha256(self.read(5518128,635)).hexdigest(),'52a7b6ca677328acac439e5a7ac452519eb559fd48fdc1c57d759d05297400a1')
  self.assertEqual(struct.unpack('<I',self.read(6022756+12,4))[0],5518128)
  self.assertEqual(hashlib.sha256(self.read(5519040,635)).hexdigest(),'4a0a52d75b06004a702c735d6d283c07bdb1be9d41f40ad85de6659330487763')
  self.assertEqual(struct.unpack('<I',self.read(6022776+12,4))[0],5519040)
  self.assertEqual(self.read(6607152,10),b'mothering\x00')
