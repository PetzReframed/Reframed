import os,struct,unittest
from pathlib import Path
from hashlib import sha256
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original executable')
class ToyPickupEvidence(unittest.TestCase):
 def test_complete_pickup_release_bases_and_literals(self):
  e=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for a,n,h in [(0x4ebad0,126,'a6da4d9250a2adac0225c0313b5cba145fc33b819d845fb161276eebed2898fc'),(0x4ebb50,134,'bafa525d081027583b11ace02d6bc4a548846c04b625c9243e9b627abad01e94'),(0x4a76f0,39,'516cc7618abdedee9d7cfe6d1001768ae288b84016619d06f9b7e1bb558669b6'),(0x4a7720,82,'7af2decdea7d3c181135cbafb774fc4c4e77239fed7b2be92ed9b2417aedf6b2')]:self.assertEqual(sha256(e.get_data(a-0x400000,n)).hexdigest(),h)
  self.assertEqual(struct.unpack('<d',e.get_data(0x1b5490,8)),(30.,))
  for a,s in [(0x64524c,b'GrabbedA'),(0x645400,b'DroppedA'),(0x6453f4,b'RestingA')]:self.assertEqual(e.get_string_at_rva(a-0x400000),s)
  self.assertEqual(e.get_data(0xebb3f,12),bytes.fromhex('b990000000bf287d6400f3a5'))
  self.assertEqual(e.get_data(0xa7731,5),bytes.fromhex('f6c4017424'))
