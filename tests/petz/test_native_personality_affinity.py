import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativePersonalityAffinityTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_affinity_and_time_wrapper(self):
  self.assertEqual(hashlib.sha256(self.read(5438320,41)).hexdigest(),'eabbb3816a02bf78c8c892f24b8108920f11044d53ea0db9d79b6b98f3a97afb')
  self.assertEqual(hashlib.sha256(self.read(5438368,302)).hexdigest(),'77772c07f7dbf85d2ae8a20693c2eef592a5d52d7beb518053c0b62c85a00c63')
  self.assertEqual(struct.unpack('<i',self.read(0x5b684c,4))[0],50)
