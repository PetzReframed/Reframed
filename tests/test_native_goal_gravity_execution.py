import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class GravityExecutionEvidence(unittest.TestCase):
 def test_complete_body_descriptor_rtti_and_branches(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:p.get_data(a-0x400000,n);raw=read(0x53ee80,440)
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'baa095d238317c165af9819add6b0c4afe397387ab9d7a541c239b28625a1f76')
  self.assertEqual(struct.unpack('<I',read(0x5be474,4))[0],0x53ee80)
  self.assertEqual(read(0x64d8e0,22).split(b'\0')[0],b'.?AVGoalGravityGame@@')
  d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32);code={i.address:(i.mnemonic,i.op_str) for i in d.disasm(raw,0x53ee80)}
  for at,want in {0x53eee3:('cmp','edx, 0x50'),0x53ef00:('mov','dword ptr [eax + 0x34], ebp'),0x53ef03:('mov','ecx, dword ptr [edi + 0x3d50]'),0x53ef8d:('call','0x4eace0'),0x53ef98:('cmp','eax, edx'),0x53efd6:('call','dword ptr [edx + 4]'),0x53f035:('ret','8')}.items():self.assertEqual(code[at],want)
  self.assertEqual(read(0x4eace0,6),bytes.fromhex('a1f8ac6600c3'))
