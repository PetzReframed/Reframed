import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class NudgedPlanEvidence(unittest.TestCase):
 def test_complete_body_descriptor_phase_table_and_capture_pins(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(struct.unpack('<I',r(0x5bee1c,4))[0],0x561bc0)
  raw=r(0x561bc0,496);self.assertEqual(hashlib.sha256(raw).hexdigest(),'2a0bca65c381416e103778a312346bb827dd0bd73dde0019b3c32a5d87d8a642')
  self.assertEqual(struct.unpack('<9I',r(0x561db0,36)),(0x561c09,0x561cd6,0x561d11,0x561cd6,0x561d36,0x561cd6,0x561cd6,0x561cd6,0x561d61))
  d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32);c={i.address:(i.mnemonic,i.op_str)for i in d.disasm(raw,0x561bc0)}
  for a,w in {0x561c09:('mov','edx, dword ptr [esi]'),0x561c0b:('mov','ebx, dword ptr [esi + 0x3310]'),0x561c42:('call','dword ptr [eax + 0xbc]'),0x561c63:('sub','ebx, eax'),0x561c68:('jle','0x561c76'),0x561c6d:('jge','0x561c76'),0x561c79:('jle','0x561c87'),0x561c7e:('jge','0x561c87'),0x561c8a:('jle','0x561c96'),0x561c94:('jl','0x561c9b'),0x561ca3:('push','eax'),0x561cc2:('jne','0x561da9'),0x561d29:('push','edi'),0x561d6c:('mov','edi, dword ptr [eax + 0x14]'),0x561d6f:('mov','ebx, dword ptr [esi]'),0x561d78:('call','0x4eace0')}.items():self.assertEqual(c[a],w)
