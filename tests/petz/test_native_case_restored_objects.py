import hashlib,os,struct,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Original EXE evidence requires PETZ_GAME_DIR')
class NativeCaseRestoredObjectsTests(unittest.TestCase):
 def test_complete_body_and_case_slot(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab');p=pefile.PE(data=raw);read=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x4e3e20,218)).hexdigest(),'d71be11604cc6f7f74eb48e1e2961ee29078b7a7dd7d38c8e3fc4a5244ac1a95')
  self.assertEqual(struct.unpack('<I',read(0x5ba5c8+0x2e4,4))[0],0x4e3e20)
  self.assertEqual(read(0x4e3e47,8),bytes.fromhex('c744241002000000')) #exactly two rows, only initial count gate
  self.assertEqual(read(0x4e3eb6,7),bytes.fromhex('668bb994360000')) #WORD session ID
  self.assertEqual(read(0x4e3ec3,3),bytes.fromhex('663b39'))
