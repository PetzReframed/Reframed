import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeReferenceCandidateFilterTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_filter_and_resize(self):
  self.assertEqual(hashlib.sha256(self.read(5018912,499)).hexdigest(),'1c94bb823bd10e41107236b3e1508540a45155ca7bbe98c153a06e27a3edf158')
  self.assertEqual(hashlib.sha256(self.read(5023760,275)).hexdigest(),'768de8d3bca1d6fe668c3c1fcbf187147dc028431fc7c40e54125d3b0f8d2989')
