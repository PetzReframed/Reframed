import unittest,os,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class MarkTerritoryDescriptorEvidence(unittest.TestCase):
 def test_full_filter_and_descriptor(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x142cc0,717)).hexdigest(),'2bfd406f4b3d49b3b8533c02e9e121864051b39ba878b3b26df0c0c97565a9e2')
  self.assertEqual(struct.unpack('<I',p.get_data(0x1be628+12,4))[0],0x542cc0)
