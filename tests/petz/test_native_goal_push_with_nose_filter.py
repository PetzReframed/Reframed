import unittest,os,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class PushWithNoseEvidence(unittest.TestCase):
 def test_full_filter_and_descriptor(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x146ca0,1324)).hexdigest(),'e5fd480454a1407ac3e56916e7f5d18cc81a33dbbb225a172f27a63f67504994')
  self.assertEqual(struct.unpack('<I',p.get_data(0x1be790+12,4))[0],0x546ca0)
