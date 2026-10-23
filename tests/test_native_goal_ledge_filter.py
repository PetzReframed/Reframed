import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeGoalLedgeFilterTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_ledge_filter(self):
  self.assertEqual(hashlib.sha256(self.read(0x537230,1479)).hexdigest(),'4795be8b5e71386f32a51139a1e442dc664e50a851ee07c5611d86f3811304e1')
  self.assertEqual(struct.unpack('<I',self.read(0x5be3e4+12,4))[0],0x537230)
  self.assertEqual(struct.unpack('<d',self.read(0x5ae378,8))[0],1.5)
