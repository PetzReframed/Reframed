import os, unittest
from pathlib import Path
from hashlib import sha256
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32,CS_OP_MEM
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original EXE required')
class AreaBackdropOwnershipEvidence(unittest.TestCase):
 def test_original_loader_replaces_owners_without_retirement_and_base_destructors_omit_them(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:p.get_data(a-0x400000,n);d=Cs(CS_ARCH_X86,CS_MODE_32);d.detail=True
  bodies=[(0x4b0390,322,'ee3ed8b9fb11a5a7de2445d3fed828bc0ce2a458c327ead29cf9ae334e914ccc'),(0x4ad5d0,434,'bb718b15149405ff1237932673bad659e4565517b84c6f1ce41035cbfc7c13a8'),(0x4afee0,363,'d1fcf13bf2a9916b7f9fb075b246a0174b951a261e9b15fcfb5262aeca97974a'),(0x4af3c0,556,'d476ba1697e0a7d164491eca0923465b327916d1928b22d1a71f69d76173b3f7')]
  for a,n,h in bodies:self.assertEqual(sha256(read(a,n)).hexdigest(),h)
  writes=[]
  for ins in d.disasm(read(0x4b0390,322),0x4b0390):
   for index,op in enumerate(ins.operands):
    if op.type==CS_OP_MEM and op.mem.disp in (0x698,0x69c,0x6a0):
     if index==0:writes.append(op.mem.disp)
     else:self.assertEqual(ins.address,0x4b04b0) # Only post-publication day pointer read.
  self.assertEqual(writes,[0x69c,0x6a0,0x698])
  for a,n,_ in bodies[1:]:
   for ins in d.disasm(read(a,n),a):
    for op in ins.operands:
     if op.type==CS_OP_MEM:self.assertNotIn(op.mem.disp,(0x698,0x69c,0x6a0,0x698-0xae8,0x69c-0xae8,0x6a0-0xae8))
