import hashlib,os,struct,unittest
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class SleepTogetherEvidence(unittest.TestCase):
 def test_complete_goal87_body_descriptor_and_capture_order(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n);raw=r(0x54bab0,67)
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'3ceb4ff6471f8f86ae3504e4818298ec90574c1873f98814cbc96bb6d0f27ee8');self.assertEqual(struct.unpack('<I',r(0x5be8ac,4))[0],0x54bab0)
  ins=list(capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(raw,0x54bab0));self.assertEqual(ins[-1].address+ins[-1].size,0x54baf3);self.assertEqual(ins[-1].mnemonic,'ret');c={i.address:(i.mnemonic,i.op_str)for i in ins}
  for a,w in {0x54bab4:('mov','ecx, dword ptr [eax + 0x34]'),0x54bab7:('mov','byte ptr [eax + 0x139], 0'),0x54bad6:('mov','ecx, dword ptr [eax + 0x28]'),0x54bad9:('mov','edx, dword ptr [eax + 0x2c]'),0x54badc:('mov','byte ptr [eax + 0x138], 1'),0x54bae3:('mov','dword ptr [eax + 0x44], 0x51'),0x54baea:('mov','dword ptr [eax + 0x68], ecx'),0x54baed:('mov','dword ptr [eax + 0x6c], edx')}.items():self.assertEqual(c[a],w)
