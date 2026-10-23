import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeDataValueComparisonTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_comparison_and_getters(self):
  self.assertEqual(hashlib.sha256(self.read(4973200,162)).hexdigest(),'e9917bda46bfef22fe6203276a4ab8493ab6f907e07e5aa02d985d8ddac6c568')
  self.assertEqual(hashlib.sha256(self.read(4972432,18)).hexdigest(),'3dc19b5aa340301ce30418a8e720ba1377f038a777769b119f7a7780f0ff8c25')
  self.assertEqual(hashlib.sha256(self.read(4966624,4)).hexdigest(),'f7e0208f5e988ae39c7a45dfddbd12921d02f9c3deb5695d4c534c8ab0ccdb0f')
  self.assertEqual(struct.unpack('<I',self.read(0x5b68a4,4))[0],0x4bdf90)
  self.assertEqual(struct.unpack('<I',self.read(0x5b688c,4))[0],0x4bc8e0)
