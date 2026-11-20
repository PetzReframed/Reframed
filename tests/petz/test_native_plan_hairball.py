import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class HairballPlanEvidence(unittest.TestCase):
 def test_complete_body_descriptor_phase_tables_and_captures(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(struct.unpack('<I',r(0x5bec9c,4))[0],0x55c5a0)
  raw=r(0x55c5a0,565);self.assertEqual(hashlib.sha256(raw).hexdigest(),'08efbcb1e5a90b4271062f3d2913878e7c757fda3a71c59fcc354e478408d7b4')
  self.assertEqual(struct.unpack('<7I',r(0x55c7d8,28)),(0x55c5f7,0x55c6a4,0x55c703,0x55c749,0x55c75f,0x55c785,0x55c6c1));self.assertEqual(list(r(0x55c7f4,21)),[0,6,6,6,1,6,6,6,2,6,6,6,3,6,6,6,4,6,6,6,5])
  d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32);c={i.address:(i.mnemonic,i.op_str)for i in d.disasm(raw,0x55c5a0)}
  for a,w in {0x55c652:('mov','ebp, dword ptr [esi]'),0x55c65d:('call','0x4783f0'),0x55c673:('call','0x490bc0'),0x55c691:('call','0x490bc0'),0x55c69c:('call','dword ptr [ebp + 0x6b4]'),0x55c714:('cmp','edx, 0xa'),0x55c790:('mov','edi, dword ptr [eax + 0x14]'),0x55c793:('mov','ebp, dword ptr [esi]'),0x55c79b:('call','0x4eace0'),0x55c7a4:('call','dword ptr [ebp + 0x8a8]')}.items():self.assertEqual(c[a],w)
