import os,hashlib,struct,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class DoorDrawingEvidence(unittest.TestCase):
 def test_full_body_and_original_door_virtuals(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(struct.unpack('<I',p.get_data(1813896,4))[0],4772400)
  self.assertEqual(hashlib.sha256(p.get_data(578096,26)).hexdigest(),'bf828efd1471fa22504dce927379d2ed8966e5888056cb77559ef7e45ad82740')
  self.assertEqual(struct.unpack('<I',p.get_data(1813900,4))[0],5144080)
  self.assertEqual(hashlib.sha256(p.get_data(949776,363)).hexdigest(),'a6950656b1496b5065cf65f7c0634d257796eb83ada44519bc2c80ed9051f134')
  self.assertEqual(struct.unpack('<I',p.get_data(1813864,4))[0],4712304)
  self.assertEqual(hashlib.sha256(p.get_data(518000,22)).hexdigest(),'3ba823e1e4055d417d17fb0a1cd62c1c839a6deaaa6fea3f59a078287c1d7ec0')
