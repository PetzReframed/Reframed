import unittest,os,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class PetSharpenFetchTargetEvidence(unittest.TestCase):
 def test_complete_bodies_and_slots(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for slot,address,size,digest in[(0x86c,0x574000,500,'88f56ce230cca53a949dfe45979a56f8745c226cce0bdb042c7429210dc34814'),(0x864,0x5736c0,1896,'6a9b1f9b9b4a4b7c2876298ad41c2d08a044f300d237e427bcbfce6349b5ccbd')]:
   self.assertEqual(hashlib.sha256(p.get_data(address-0x400000,size)).hexdigest(),digest)
   for table in[0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',p.get_data(table+slot-0x400000,4))[0],address)
