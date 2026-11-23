"""Original evidence for a moved Wicker Basket or Nest Bed re-clamping its toys (web/petz/native-sprite-bask.js).

Sprite_Bask::FixRects 493730 (+1ac of both modules' root tables, through the
EXE Sprite_Bask table 5abcd0) stores 1 in its own bool argument when the basket
moved (+238) or the caller forced it, just before +23c(0); the SetRects (+2f0)
loop reads that argument back. So after every move each child whose +20
(GetIsToyz) is true is SetRects 4939c0(child, 1) and is clamped inside the band.
"""
import os,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
EXE=Path(os.environ.get('PETZ_GAME_DIR',''))/'Petz 5.exe'
md=Cs(CS_ARCH_X86,CS_MODE_32)
class SpriteBaskFixRectsMove(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  if not EXE.exists():raise unittest.SkipTest('Original Petz 5 executable is not installed')
  cls.exe=pefile.PE(str(EXE),fast_load=True)
 def asm(self,a,n):return[f'{hex(i.address)} {i.mnemonic} {i.op_str}'.strip()for i in md.disasm(self.exe.get_data(a-0x400000,n),a)]
 def test_fixrects_sets_its_force_argument_after_a_move(self):
  # The argument sits at [esp+0x54]: 0x34 locals, four saved registers, the SEH frame, the return address.
  self.assertEqual(self.asm(0x493745,3),['0x493745 sub esp, 0x34'])
  self.assertEqual(self.asm(0x493827,0x26),['0x493827 mov edx, dword ptr [esi]','0x493829 mov ecx, esi','0x49382b call dword ptr [edx + 0x238]','0x493831 test al, al','0x493833 jne 0x49383d',
   '0x493835 mov al, byte ptr [esp + 0x54]','0x493839 test al, al','0x49383b je 0x4938ba','0x49383d mov eax, dword ptr [esi]','0x49383f push edi','0x493840 mov ecx, esi',
   '0x493842 mov byte ptr [esp + 0x58], 1','0x493847 call dword ptr [eax + 0x23c]'])
 def test_setrects_loop_reads_the_argument_back_for_toy_children(self):
  self.assertEqual(self.asm(0x4938c4,0x27),['0x4938c4 mov ecx, dword ptr [esp + 0x38]','0x4938c8 mov ecx, dword ptr [ecx + ebx*4]','0x4938cb mov edx, dword ptr [ecx]','0x4938cd call dword ptr [edx + 0x20]',
   '0x4938d0 test al, al','0x4938d2 je 0x4938eb','0x4938d4 mov ecx, dword ptr [esp + 0x54]','0x4938d8 mov edx, dword ptr [esp + 0x38]','0x4938dc mov eax, dword ptr [esi]','0x4938de push ecx',
   '0x4938df mov ecx, dword ptr [edx + ebx*4]','0x4938e2 push ecx','0x4938e3 mov ecx, esi','0x4938e5 call dword ptr [eax + 0x2f0]'])
 def test_sprite_bask_table_routes_fixrects_and_setrects(self):
  rd=lambda a:int.from_bytes(self.exe.get_data(a-0x400000,4),'little')
  self.assertEqual([rd(0x5abcd0+0x1ac),rd(0x5abcd0+0x2f0)],[0x493730,0x4939c0])
if __name__=='__main__':unittest.main()
