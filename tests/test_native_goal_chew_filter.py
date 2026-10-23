import unittest,os,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class ChewEvidence(unittest.TestCase):
 def test_full_body_and_actual_descriptor_slot(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x13a5d0,0x5b7)).hexdigest(),'b571d7f268d12881bb32b4e6869ee32d0776e12cf1de7802295bb6b4d86f7e9a')
  self.assertEqual(struct.unpack('<I',p.get_data(0x1be328,4))[0],0x53a5d0)

  self.assertEqual(struct.unpack('<d',p.get_data(0x1a9570,8))[0],0.5)
  self.assertEqual(struct.unpack('<d',p.get_data(0x1abc50,8))[0],3.0)
