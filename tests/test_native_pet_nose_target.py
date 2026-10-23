import unittest,os,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class PetNoseTargetEvidence(unittest.TestCase):
 def test_complete_body_and_root_slots(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x173100,739)).hexdigest(),'7c52ec521552c84e1d135bc2972ef4160e8b86d41afa8ebb4edbc0f170d31c9a')
  for table in[0x5b88c0,0x5b92d8]:
   self.assertEqual(struct.unpack('<I',p.get_data(table+0x85c-0x400000,4))[0],0x573100)
   self.assertEqual(struct.unpack('<I',p.get_data(table+0x840-0x400000,4))[0],0x571c70)

 def test_complete_shared_object_selector(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x171c70,474)).hexdigest(),'8035fffca01ccd709f440110024d3b26f5cfb8e42d5d70e766c4feb9b7504a31')
