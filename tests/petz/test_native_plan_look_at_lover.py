import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class LookAtLoverPlanEvidence(unittest.TestCase):
 def test_complete_body_tables_and_native_call_order(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(struct.unpack('<I',r(0x5bed4c,4))[0],0x55ec20)
  raw=r(0x55ec20,697);self.assertEqual(hashlib.sha256(raw).hexdigest(),'ed56ce9816a61ef789bc83cd5a383f3be80b96d40eefdbe404574414cdf93c49')
  table=r(0x55eedc,37);self.assertEqual(hashlib.sha256(table).hexdigest(),'24558f32d5af6593dcbb40cd03e8904d8c1c280be53319430a3a894fc01cb653')
  self.assertEqual(struct.unpack('<6I',table[:24]),(0x55ed6c,0x55edd0,0x55ee07,0x55ee36,0x55ee7a,0x55ed91))
  mapping={0:0,4:1,8:2,9:3,12:4};self.assertEqual(list(table[24:]),[mapping.get(i,5)for i in range(13)])
  d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32);c={i.address:(i.mnemonic,i.op_str)for i in d.disasm(raw,0x55ec20)}
  for a,w in {0x55ec35:('sub','esp, 0x148'),0x55ec7c:('mov','eax, dword ptr [edi + 0x28]'),0x55ec95:('mov','ebx, dword ptr [eax + 0x3d50]'),0x55eccf:('mov','eax, dword ptr [ebp + 0x38]'),0x55ecd7:('push','0x34'),0x55ecf9:('call','dword ptr [edx + 0x10]'),0x55ed03:('mov','dword ptr [esp + 0x160], 0xffffffff'),0x55ed1e:('call','0x500900'),0x55ed2c:('mov','dword ptr [esp + 0x58], ebx'),0x55ed48:('push','8'),0x55ee17:('mov','dword ptr [esp + 0x20], edx'),0x55ee1b:('call','0x490a00'),0x55ee44:('mov','eax, dword ptr [eax + 0x44]'),0x55ee60:('cmp','dword ptr [edi + 0x40], 4')}.items():self.assertEqual(c[a],w)
 def test_two_choice_and_exception_cleanup(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(r(0x490a00,48)).hexdigest(),'b58830937a28490c8257fa3e419aa04fa2796541421cf455d3ee43c89f443900')
  d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32);c={i.address:(i.mnemonic,i.op_str)for i in d.disasm(r(0x5a3a40,22),0x5a3a40)}
  self.assertEqual(c[0x5a3a46],('jmp','0x4acbf0'));self.assertEqual(c[0x5a3a51],('jmp','0x4d2690'))
