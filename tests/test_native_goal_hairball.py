import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class HairballEvidence(unittest.TestCase):
 def test_complete_body_descriptor_rtti_and_order(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n);u=lambda a:struct.unpack('<I',r(a,4))[0]
  self.assertEqual(u(0x5be500),0x5401e0);self.assertEqual(r(u(u(0x5be4f8)+12)+8,40).split(b'\0')[0],b'.?AVGoalHairball@@')
  raw=r(0x5401e0,95);self.assertEqual(hashlib.sha256(raw).hexdigest(),'ca40786aa35cf664f2755283ffc8064f83b8baa35a478247fb0f4a63e4c756b9')
  d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32);c={i.address:(i.mnemonic,i.op_str) for i in d.disasm(raw,0x5401e0)}
  for a,w in {0x540200:('mov','edx, dword ptr [esi + 0x34]'),0x540203:('mov','byte ptr [esi + 0x139], 0'),0x540211:('jle','0x54023b'),0x540216:('jg','0x54023b'),0x54022e:('call','dword ptr [edx + 0x3a0]'),0x540234:('mov','dword ptr [esi + 0x44], 0x25'),0x54023c:('ret','8')}.items():self.assertEqual(c[a],w)
