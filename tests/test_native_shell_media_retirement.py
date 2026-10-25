import os,unittest,hashlib
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class MediaRetirementEvidence(unittest.TestCase):
 def test_complete_body_and_children(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0xd7000,149)).hexdigest(),'7d61e48f6be8875964f8ce0dbf4c38056473ff60a5cce9783cb829fd4a8fbd45')
  self.assertEqual(p.get_data(0xd6b80,13),bytes.fromhex('68602148006a0283c1086a0451'))
  self.assertEqual(p.get_data(0x82160,26),bytes.fromhex('568bf18b0685c0740f50e8711efeff83c404c706000000005ec3'))
  imports={i.address:i.name for d in p.DIRECTORY_ENTRY_IMPORT for i in d.imports}
  self.assertEqual(imports[0x5a70bc],b'DeleteObject')
