import os,unittest,hashlib,struct
from pathlib import Path
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class StateTurnEvidence(unittest.TestCase):
 def test_complete_body_and_descriptor(self):
  import pefile
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x5277f0-0x400000,226)).hexdigest(),'7c2d85b465511cebb62cb1b9175423d403aadd0101bf3155574e9ea274b02cf0')
  self.assertEqual(struct.unpack('<I',p.get_data(0x5bf154-0x400000,4))[0],0x5277f0)
  self.assertEqual(p.get_data(0x52785e-0x400000,32),bytes.fromhex('6863000040516a00683a00004068e80300006a00683900004056ff9090000000'))
