import unittest,os,hashlib,struct
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original EXE')
class NearbyTargetEvidence(unittest.TestCase):
 def test_complete_body_and_root_slots(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));body=p.get_data(0x180a90,478)
  self.assertEqual(hashlib.sha256(body).hexdigest(),'8034de4d3cc70ed3726d5deee109ddd83400b34cdaaa4832451fdc6eeff934b9')
  ins=list(capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(body,0x580a90));self.assertEqual((ins[-1].mnemonic,ins[-1].op_str),('ret','4'))
  self.assertIn('0x59430c',[i.op_str for i in ins if i.mnemonic=='call'])
  for t in[0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',p.get_data(t+0x958-0x400000,4))[0],0x580a90)
