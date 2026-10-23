import unittest,os,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class PlayFetchEvidence(unittest.TestCase):
 def test_full_filter_and_descriptor(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x1452d0,1725)).hexdigest(),'f3d024372844fbc88a5f7d11f1aa1a57adf50e5f8bf860885b0a999b7e60367c')
  self.assertEqual(struct.unpack('<I',p.get_data(0x1be740+12,4))[0],0x5452d0)

  self.assertEqual(struct.unpack('<d',p.get_data(0x1abc50,8))[0],3.0)
  self.assertEqual(struct.unpack('<d',p.get_data(0x1ae378,8))[0],1.5)
