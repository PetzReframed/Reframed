import unittest,os,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class CatnapEvidence(unittest.TestCase):
 def test_full_body_and_actual_descriptor_slot(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x1389a0,0x349)).hexdigest(),'bce35ac190ea92d882e66299975cbcaecf64a478660e169d1d08d676aad931e6')
  self.assertEqual(struct.unpack('<I',p.get_data(0x1be364,4))[0],0x5389a0)
