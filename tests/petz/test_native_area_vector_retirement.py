import os,unittest,hashlib
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class AreaVectorRetirementEvidence(unittest.TestCase):
 def test_complete_body_and_adjusted_deleting_call(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0xcf1f0,355)).hexdigest(),'84f0ffe9e85de7fe52a6977edf5f56082802f9bda8f7a7c3016d0f7483411b09')
  self.assertEqual(p.get_data(0xcf209,3),bytes.fromhex('83ec20'))
  self.assertEqual(p.get_data(0xcf2b1,11),bytes.fromhex('8d4c02048b440204ff5008'))
