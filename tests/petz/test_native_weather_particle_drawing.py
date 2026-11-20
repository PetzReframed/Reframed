import os,struct,unittest,hashlib
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class WeatherDrawingEvidence(unittest.TestCase):
 def test_original_rain_snow_inherited_drawing_slots(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for root in [0x5bcc40,0x5bcf94]:
   for slot,target in [(0x50,0x47e770),(0x74,0x4ac7e0),(0x120,0x47e700)]:self.assertEqual(struct.unpack('<I',p.get_data(root+slot-0x400000,4))[0],target)
  self.assertEqual(hashlib.sha256(p.get_data(0x7e770,22)).hexdigest(),'3ba823e1e4055d417d17fb0a1cd62c1c839a6deaaa6fea3f59a078287c1d7ec0')
  self.assertEqual(hashlib.sha256(p.get_data(706528,46)).hexdigest(),'804367b6dcbcb57c9df0bfaea4aea5a5eb6dadeb0ca1ce2f6e04eb1e513f83ad')
  self.assertEqual(hashlib.sha256(p.get_data(517888,73)).hexdigest(),'9ddb85a685751211047c68d7cd5d41cd2f5336f96cff42aaeebbdd38a80d7f93')
  self.assertEqual(p.get_data(0xbaf80,3),bytes.fromhex('c21000'))
  for slot,target in [(0x50,0x47e770),(0x74,0x4baf80),(0x120,0x47e700)]:self.assertEqual(struct.unpack('<I',p.get_data(0x5b64c8+slot-0x400000,4))[0],target)
