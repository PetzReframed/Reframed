import os,unittest,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class RelativePointEvidence(unittest.TestCase):
 def test_body_tables_and_exception_unwind(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x4b5130,301)).hexdigest(),'f9654caeb304aee31cf8ea365e9918b24733ff54057f7eda144b36dee12956d4')
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',read(table+0x318,4))[0],0x4b5130)
  self.assertEqual(read(0x5dd2c0,8).hex(),'ffffffff30935900')
  self.assertEqual(read(0x4d594d,6).hex(),'8b0d94a06600')
  self.assertEqual(read(0x4d595d,6).hex(),'ff908c010000')
  self.assertEqual(read(0x599330,23).hex(),'8b45d083e00185c00f84080000008d4de4e9aa38f1ffc3')
if __name__=='__main__':unittest.main()
