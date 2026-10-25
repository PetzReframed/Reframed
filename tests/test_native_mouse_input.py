import hashlib,os,struct,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class MouseInputEvidence(unittest.TestCase):
 def test_complete_original_body_and_canonical_slots(self):
  exe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:exe.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x4cb680,449)).hexdigest(),'f22268e46222def181235ec300f73155341dde4af876e68c06f5af10715d3207')
  self.assertEqual(struct.unpack('<III',read(0x5b70f0,12)),(0x4cb680,0x4a7500,0x4cb850))
  for slot,target in [(0x21c,0x420960),(0x28,0x420c10),(0x220,0x4a86e0),(0x84,0x47e820),(0x50,0x47e770),(0x74,0x4cbdc0),(0x120,0x47e700)]:self.assertEqual(struct.unpack('<I',read(0x5b7124+slot,4))[0],target)
