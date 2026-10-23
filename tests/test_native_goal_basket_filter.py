import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeGoalBasketFilterTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_filter_and_original_name(self):
  self.assertEqual(hashlib.sha256(self.read(0x541020,1088)).hexdigest(),'3af06727b15f52f0d1fc1f498008b729ff73d7b14e96e15abaeee83a5bf54db5')
  self.assertEqual(struct.unpack('<I',self.read(0x5be560+12,4))[0],0x541020)
  self.assertEqual(self.read(6607340,9),b'inBasket\x00')
