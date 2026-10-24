import os,unittest,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class ActionStateEvidence(unittest.TestCase):
 def test_body_and_descriptor(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x104250,0xb1a)).hexdigest(),'0c8a4cd37fc49fe782f3850e195ef69521a0ae42eaf498e9da97bf3defb11107')
  self.assertEqual(struct.unpack('<I',p.get_data(0x1be0f8+4,4))[0],0x504250)
  self.assertEqual(p.get_data(0x69cd0,15),bytes.fromhex('8b442404c7410803000000894174c2'))
  self.assertEqual(struct.unpack('<I',p.get_data(0x1ba5c8+0x2a8,4))[0],0x4a8ce0)
 def test_scratching_post_sound_dispatch_and_complete_selector(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Toyz/Wool Scratching Post.toy'))
  self.assertEqual(struct.unpack('<I',p.get_data(0x249c+0x2a8,4))[0],0x10001220)
  self.assertEqual(hashlib.sha256(p.get_data(0x1220,90)).hexdigest(),'5a31911eb96325b523f5c508b0689baa62f56dc72a79c9524bb2cad25e7ec352')
