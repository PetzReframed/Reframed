import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeGoalSprayFilterTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_filter_and_original_name(self):
  self.assertEqual(hashlib.sha256(self.read(0x54cc20,1437)).hexdigest(),'ab956700f683888504ba91f3fdb78acd29bb974a886d9dde94e445a7e4fd5611')
  self.assertEqual(struct.unpack('<I',self.read(0x5be920+12,4))[0],0x54cc20)
  self.assertEqual(self.read(6606648,12),b'spraySprite\x00')
