import os,struct,hashlib,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class MousePetProximityEvidence(unittest.TestCase):
 def test_full_body_slot_thresholds_and_exact_eh_children(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));d=Cs(CS_ARCH_X86,CS_MODE_32)
  self.assertEqual(hashlib.sha256(p.get_data(0x12cdc0,0x219)).hexdigest(),'fdcbf55db1337bad8600f7547c821af07f9a771548c01f0a06d16ec5932debda')
  self.assertEqual(struct.unpack('<I',p.get_data(0x1b7124+0x48c,4))[0],0x52cdc0)
  self.assertEqual(struct.unpack('<4I',p.get_data(0x1e5d58,16)),(0xffffffff,0x5a1250,0,0x5a1258))
  for a,want in [(0x48216a,('call','0x463fe0')),(0x482172,('mov','dword ptr [esi], 0')),(0x5a1250,('lea','ecx, [ebp - 0x18]')),(0x5a1253,('jmp','0x482160')),(0x5a1258,('lea','ecx, [ebp - 0x30]')),(0x5a125b,('jmp','0x405830')),(0x52cded,('call','dword ptr [eax + 0x34]')),(0x52cdff,('cmp','eax, 0x5a')),(0x52ce65,('call','0x41b6b0')),(0x52ce77,('call','0x4058d0')),(0x52cee1,('call','0x45b320')),(0x52cef1,('call','dword ptr [edx + 0x4b4]')),(0x52cf25,('cmp','eax, 0x14')),(0x52cf33,('call','dword ptr [edx + 0x310]')),(0x52cf7e,('call','dword ptr [eax + 0x4b4]')),(0x52cf97,('mov','esi, dword ptr [esi + 0x3d4c]'))]:
   self.assertEqual(next((i.mnemonic,i.op_str) for i in d.disasm(p.get_data(a-0x400000,10),a)),want)
