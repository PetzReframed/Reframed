import hashlib,os,struct,unittest
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class AdoptionKitFaceoffEvidence(unittest.TestCase):
 def test_complete_body_descriptor_and_plan_selection(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:p.get_data(a-0x400000,n);raw=read(0x5365c0,48)
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'3063fe35687e40ce6597edc61dca9add63aab55ab92c26221d3dc3695625962a')
  self.assertEqual(struct.unpack('<I',read(0x5be438,4))[0],0x5365c0)
  c={i.address:(i.mnemonic,i.op_str)for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(raw,0x5365c0)}
  for a,w in {0x5365c4:('mov','eax, dword ptr [ecx + 0x34]'),0x5365c7:('mov','byte ptr [ecx + 0x139], 0'),0x5365d5:('jle','0x5365ed'),0x5365da:('jg','0x5365ed'),0x5365e6:('mov','dword ptr [ecx + 0x44], 1'),0x5365ed:('ret','8')}.items():self.assertEqual(c[a],w)
