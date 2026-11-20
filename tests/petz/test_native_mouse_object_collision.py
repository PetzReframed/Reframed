import os,struct,hashlib,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class MouseObjectCollisionEvidence(unittest.TestCase):
 def test_full_body_slot_unwind_and_source_call_arguments(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));d=Cs(CS_ARCH_X86,CS_MODE_32)
  self.assertEqual(hashlib.sha256(p.get_data(0x12e200,0x272)).hexdigest(),'f67af6ecb2b97da5077766b08c60c1b1d6c5e6e4156f98ba66371ec41fcec552')
  self.assertEqual(struct.unpack('<I',p.get_data(0x1b7124+0x4a8,4))[0],0x52e200)
  self.assertEqual(struct.unpack('<2I',p.get_data(0x1e5ef0,8)),(0xffffffff,0x5a1420))
  for a,want in [(0x5a1423,('jmp','0x4e99e0')),(0x52e256,('call','dword ptr [eax + 0x384]')),(0x52e281,('and','al, 0xfb')),(0x52e283,('add','eax, 0xf')),(0x52e2cd,('call','0x4aca60')),(0x52e2ef,('cmp','eax, 0x64')),(0x52e30f,('push','0x643c98')),(0x52e314,('push','0x63bf30')),(0x52e33d,('call','dword ptr [edx + 0x328]')),(0x52e3a3,('push','0xa')),(0x52e3a5,('push','2')),(0x52e3af,('call','0x490bc0')),(0x52e3bc,('call','0x490bc0')),(0x52e3cc,('call','0x490880')),(0x52e3ed,('call','dword ptr [eax + 0x298]')),(0x52e3f5,('push','0x19')),(0x52e40e,('call','dword ptr [edx + 0x274]')),(0x4e9a13,('mov','dword ptr [edi], 0'))]:
   self.assertEqual(next((i.mnemonic,i.op_str) for i in d.disasm(p.get_data(a-0x400000,10),a)),want)
