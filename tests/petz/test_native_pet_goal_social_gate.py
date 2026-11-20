import unittest,os,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class SocialGateEvidence(unittest.TestCase):
 def test_complete_bodies_and_slots(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for address,size,digest,slot in [(0x520140,116,'a8e000e7ab311895a11933baf608ce819961df55ab065b9eb9871db5a963d58f',0x7e0),(0x57e440,117,'229e89a8ce0c7310ddaf66d061a782370bb449767ce7228ebfdd1ac2a47a6ede',0x7e4)]:
   self.assertEqual(hashlib.sha256(p.get_data(address-0x400000,size)).hexdigest(),digest)
   for root in [0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',p.get_data(root+slot-0x400000,4))[0],address)
