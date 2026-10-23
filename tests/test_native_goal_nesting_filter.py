import unittest,os,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class NestingEvidence(unittest.TestCase):
 def test_full_filter_and_descriptor(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x143f20,1244)).hexdigest(),'fea79430b576d07300ccccec977a769eb525ef3d266717cb93cb380207bfedcb')
  self.assertEqual(struct.unpack('<I',p.get_data(0x1be6b4+12,4))[0],0x543f20)
