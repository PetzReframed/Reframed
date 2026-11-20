import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeGoalManagerRequestTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_request_and_clear(self):
  self.assertEqual(hashlib.sha256(self.read(5358176,494)).hexdigest(),'eedf2e8be1f1a211c94f14a8949603d2602b670b3e2a92a0683f7b233737be6b')
  self.assertEqual(hashlib.sha256(self.read(5354352,56)).hexdigest(),'75005a17b67b5301e4d8bc886514b7c91a893838843e3cd37d58074d6782067a')

 def test_canonical_personality_getter(self):
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:
   self.assertEqual(struct.unpack('<I',self.read(table+0x2ec,4))[0],0x4cfde0)
  self.assertEqual(self.read(0x4cfde0,7),bytes.fromhex('8b81443d0000c3'))
