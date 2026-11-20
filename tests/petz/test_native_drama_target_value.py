import unittest,os,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class EmotionTargetValueEvidence(unittest.TestCase):
 def test_actual_table_slot_and_entire_query(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(struct.unpack('<I',p.get_data(0x1be094,4))[0],0x4ff6c0)
  self.assertEqual(hashlib.sha256(p.get_data(0xff6c0,68)).hexdigest(),'7a5b756b36d0103c4bb884edc04df6833c0e403841412bc539e5596c5cf3418b')
