import unittest,os,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class TargetConfigEvidence(unittest.TestCase):
 def test_full_body_and_slot(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x151d70,226)).hexdigest(),'3f771eeda92b64678bb096b4c6dbeb362a0454cd7377597dadd28d12140077d0')
  self.assertEqual(struct.unpack('<I',p.get_data(0x1b88c0+0x814,4))[0],0x551d70)
