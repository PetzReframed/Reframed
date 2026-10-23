import os,hashlib,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class FilmstripBuildDibEvidence(unittest.TestCase):
 def test_complete_build_and_global_dib_loader(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(230496,211)).hexdigest(),'2547b40bfcda13b9176f5714c0d3e0cc1137cdd9a4bbcdc5b95e7565ff063449')
  self.assertEqual(hashlib.sha256(p.get_data(238384,297)).hexdigest(),'ebb48a73ee72866256f8510878e249fe5181f192b8aa3e902179d8c859855642')
