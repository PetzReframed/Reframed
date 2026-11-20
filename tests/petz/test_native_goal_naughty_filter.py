import unittest,os,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class NaughtyEvidence(unittest.TestCase):
 def test_full_filter_and_descriptor(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x143bb0,666)).hexdigest(),'a304f714e732b147a771f31318242bcc9498b9d19a839c2b83e7cb0ee4f6d5ea')
  self.assertEqual(struct.unpack('<I',p.get_data(0x1be6a0+12,4))[0],0x543bb0)
