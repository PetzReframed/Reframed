import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class NestingGoalEvidence(unittest.TestCase):
 def test_full_body_descriptor_and_plan_parameter_order(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(struct.unpack('<I',r(0x5be6b8,4))[0],0x544400)
  raw=r(0x544400,441);self.assertEqual(hashlib.sha256(raw).hexdigest(),'f28d5ab550a3eed141a1b1718dd15f6e85f7089f35119354515b9ddbcfd3f689')
  d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32);c={i.address:(i.mnemonic,i.op_str)for i in d.disasm(raw,0x544400)}
  for a,w in {0x54442a:('mov','eax, dword ptr [esi + 0x34]'),0x54442d:('mov','byte ptr [esi + 0x139], bl'),0x544454:('cmp','eax, 2'),0x544468:('mov','dword ptr [eax + 0x34], ebp'),0x54446b:('mov','ecx, dword ptr [edi + 0x3d50]'),0x54447d:('mov','byte ptr [esi + 0x138], bl'),0x54448b:('call','dword ptr [edx + 0x35c]'),0x5444ab:('call','dword ptr [edx + 0x358]'),0x5444d8:('mov','dword ptr [esi + 0x44], 0x51'),0x5444df:('mov','dword ptr [esi + 0x68], ebx'),0x5444e2:('call','dword ptr [0x5a73a8]'),0x5444f1:('mov','dword ptr [esi + 0x70], ebx'),0x5444f7:('cmp','edx, 0x46'),0x54450c:('lea','ecx, [esi + 0x48]'),0x54450f:('mov','dword ptr [esi + 0x44], 0x50'),0x54456a:('mov','dword ptr [esi + 0x44], 0x60')}.items():self.assertEqual(c[a],w)
