import os,unittest,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class NativePetStateCatMomentTests(unittest.TestCase):
 def test_complete_state_body_and_descriptor(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x50adb0,924)).hexdigest(),'83784e11d85f40d2db110d39d35ca3fcb5e54457e3126a86a4fb9836d110f58f')
  self.assertEqual(struct.unpack('<I',read(0x5be198+4,4))[0],0x50adb0)
