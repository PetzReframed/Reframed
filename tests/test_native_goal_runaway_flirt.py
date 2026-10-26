import hashlib,os,struct,unittest
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class RunawayFlirtEvidence(unittest.TestCase):
 def test_complete_goal80_body_descriptor_and_peer_role_order(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n);raw=r(0x549120,133)
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'49366fef5c0695beb05e6b27dc1347b4a8e4b3e5bf467a36c5c380bdecdb4cb2');self.assertEqual(struct.unpack('<I',r(0x5be820,4))[0],0x549120)
  ins=list(capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(raw,0x549120));self.assertEqual(ins[-1].address+ins[-1].size,0x5491a5);self.assertEqual(ins[-1].mnemonic,'ret');c={i.address:(i.mnemonic,i.op_str)for i in ins}
  for a,w in {0x549140:('mov','eax, dword ptr [esi + 0x34]'),0x549143:('mov','byte ptr [esi + 0x139], 1'),0x549169:('mov','dword ptr [esi + 0x44], 0x4b'),0x54917b:('call','dword ptr [edx + 0xc]'),0x54917e:('cmp','dword ptr [eax + 4], 0x50'),0x549184:('mov','eax, dword ptr [eax + 0x28]'),0x549187:('mov','ecx, dword ptr [esi + 0x28]'),0x549190:('sete','al'),0x54919b:('mov','ecx, dword ptr [esi + 0x28]')}.items():self.assertEqual(c[a],w)
