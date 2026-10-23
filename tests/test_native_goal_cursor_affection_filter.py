import unittest,os,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class CursorAffectionEvidence(unittest.TestCase):
 def test_full_body_and_actual_descriptor_slot(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x1368d0,0x56a)).hexdigest(),'7b6fac050ae961791f490cb7427e16410e0b988331385b825cbe00fafeb7894e')
  self.assertEqual(struct.unpack('<I',p.get_data(0x1be418,4))[0],0x5368d0)
