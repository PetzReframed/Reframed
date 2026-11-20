import unittest,os,hashlib,struct
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original EXE')
class ContainerSelectionEvidence(unittest.TestCase):
 def test_complete_body_and_all_root_slots(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));body=p.get_data(0xb8110,502)
  self.assertEqual(hashlib.sha256(body).hexdigest(),'95b4029fea3f7f4d94f18e8db274c555b9ced844871dbecb88620dd88f8c14a3')
  ins=list(capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(body,0x4b8110));self.assertEqual(ins[-1].mnemonic,'ret')
  calls=[i.op_str for i in ins if i.mnemonic=='call'];self.assertIn('0x41b990',calls);self.assertIn('0x4c13d0',calls)
  for t in[0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',p.get_data(t+0x3f4-0x400000,4))[0],0x4b8110)
