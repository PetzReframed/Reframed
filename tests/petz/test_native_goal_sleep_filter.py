import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeGoalSleepFilterTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_filter_and_original_name(self):
  self.assertEqual(hashlib.sha256(self.read(0x54ac70,1649)).hexdigest(),'b1735399419628c58a98f39440651ee22a3ebf7e3bd163b4afd8c64ced9f0e5e')
  self.assertEqual(struct.unpack('<I',self.read(0x5be894+12,4))[0],0x54ac70)
  self.assertEqual(self.read(6622340,6),b'sleep\x00')
