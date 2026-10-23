import unittest,os,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class PreferredTargetEvidence(unittest.TestCase):
 def test_complete_body_and_neutral_constant(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x12fe20,680)).hexdigest(),'87d5b05561cb5b218049c42500b537cc831b38860c3f2fd189b5003167e12898')
  self.assertEqual(struct.unpack('<i',p.get_data(0x1b684c,4))[0],50)
