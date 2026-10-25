import os,struct,hashlib,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class MouseInteractionStateEvidence(unittest.TestCase):
 def test_complete_bodies_slots_and_direct_children(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));data=lambda a,n:p.get_data(a-0x400000,n);d=Cs(CS_ARCH_X86,CS_MODE_32)
  bodies=[(0x52c570,0x49d,'782f952569ac4b6b1a4159b8bb253193c701f4dc88809c084fc088d5e847fb90'),(0x52ca10,0xf3,'050cede0ec2de76dfbe57dcdad9998c68e395fac96caf79c787a0660a159e62c'),(0x52cb10,0x46,'8f24611d8555852f3a717a3c13af7a735d1b2465c5bbb80c13d2cd124117a559')]
  for address,length,digest in bodies:
   self.assertEqual(hashlib.sha256(data(address,length)).hexdigest(),digest)
   last=list(d.disasm(data(address,length),address))[-1];self.assertEqual((last.mnemonic,last.op_str),('ret','8'))
  for slot,target in [(0x478,0x52c570),(0x47c,0x52ca10),(0x480,0x52cb10),(0x328,0x4b5490),(0x394,0x4b6c90)]:self.assertEqual(struct.unpack('<I',data(0x5b7124+slot,4))[0],target)
  code={i.address:(i.mnemonic,i.op_str) for i in d.disasm(data(0x52c570,0x49d),0x52c570)}
  for address,target in [(0x52c59c,0x4826c0),(0x52c5b9,0x4ba5a0),(0x52c628,0x455140),(0x52c779,0x45eb20),(0x52c80a,0x4cbbd0),(0x52c9df,0x4826c0)]:self.assertEqual(code[address],('call',hex(target)))
  self.assertEqual(code[0x52c865],('call','dword ptr [0x5a73a8]'))
  self.assertEqual(code[0x52c85c],('mov','edi, dword ptr [esi + 0x3d4c]'))
  self.assertEqual(code[0x52c86b],('mov','edx, dword ptr [edi]'))
