"""Original evidence for the Surprise contents following a moved present (web/petz/native-surprise.js).

A closed present does not update its contents: Host::RunUpdate 4c0c20 runs its
children only when the Host state +10c is 3. The lid and the Bubble Maker are
moved only by the present's FixRects 4a14b0. When the present moved (+238) or
the caller forced it, FixRects stores 1 in its own bool argument before calling
+23c(0), and the SetRects (+2f0) loop reads that argument back, so every child
is SetRects(child, 1) after a move: the lid (adjective 2 = 25) takes the
present's draw top-left and other contents are nudged inside the band.
"""
import os,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
EXE=Path(os.environ.get('PETZ_GAME_DIR',''))/'Petz 5.exe'
md=Cs(CS_ARCH_X86,CS_MODE_32)
class SurpriseLidRect(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  if not EXE.exists():raise unittest.SkipTest('Original Petz 5 executable is not installed')
  cls.exe=pefile.PE(str(EXE),fast_load=True)
 def asm(self,a,n):return[f'{hex(i.address)} {i.mnemonic} {i.op_str}'.strip()for i in md.disasm(self.exe.get_data(a-0x400000,n),a)]
 def test_fixrects_sets_its_force_argument_after_a_move(self):
  # The argument sits at [esp+0x54] (0x34 locals, four saved registers, the SEH frame, the return address).
  self.assertEqual(self.asm(0x4a14c5,3),['0x4a14c5 sub esp, 0x34'])
  self.assertEqual(self.asm(0x4a15a7,0x2a),['0x4a15a7 mov edx, dword ptr [esi]','0x4a15a9 mov ecx, esi','0x4a15ab call dword ptr [edx + 0x238]','0x4a15b1 test al, al','0x4a15b3 jne 0x4a15c1',
   '0x4a15b5 mov al, byte ptr [esp + 0x54]','0x4a15b9 test al, al','0x4a15bb je 0x4a165c','0x4a15c1 mov eax, dword ptr [esi]','0x4a15c3 push edi','0x4a15c4 mov ecx, esi',
   '0x4a15c6 mov byte ptr [esp + 0x58], 1','0x4a15cb call dword ptr [eax + 0x23c]'])
  # One push (edi = 0, the +23c argument) moves the slot to [esp+0x58]; the SetRects loop reads it back unpushed.
  self.assertEqual(self.asm(0x4a1676,0x17),['0x4a1676 mov ecx, dword ptr [esp + 0x54]','0x4a167a mov edx, dword ptr [esp + 0x38]','0x4a167e mov eax, dword ptr [esi]','0x4a1680 push ecx',
   '0x4a1681 mov ecx, dword ptr [edx + ebx*4]','0x4a1684 push ecx','0x4a1685 mov ecx, esi','0x4a1687 call dword ptr [eax + 0x2f0]'])
 def test_closed_host_does_not_update_its_children(self):
  ins=self.asm(0x4c0c20,0x1c)
  self.assertEqual(ins[5:7],['0x4c0c2a cmp dword ptr [edi + 0x10c], 3','0x4c0c31 jne 0x4c0c7f'])
 def test_sprite_bask_fixrects_uses_the_same_idiom(self):
  # Sprite_Bask::FixRects 493730 (reported for the Basket port, not changed here).
  self.assertIn('0x493842 mov byte ptr [esp + 0x58], 1',self.asm(0x49383d,0x10))
  self.assertIn('0x4938d4 mov ecx, dword ptr [esp + 0x54]',self.asm(0x4938cd,0x10))
if __name__=='__main__':unittest.main()
