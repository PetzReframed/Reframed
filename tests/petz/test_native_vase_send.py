"""Vase send (port addition): what the original leaves free and how it puts a toy in an Area.

The right press on a Marble Vase and on its flowers is the empty base body in the original, and
Host::InitFillToyz places a toy in any Area with SetDrawPt then Oberon::MoveAlpoToHost; the port's
web/petz/native-vase-send.js relies on both."""
import os,struct,unittest
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
BASE=0x400000

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class VaseSendSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.exe=pefile.PE(os.path.join(os.environ['PETZ_GAME_DIR'],'Petz 5.exe'));cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def dword(self,address):return self.exe.get_dword_at_rva(address-BASE)
 def calls(self,start,size):return[(i.address,i.op_str)for i in self.md.disasm(self.exe.get_data(start-BASE,size),start)if i.mnemonic=='call']
 def test_right_press_on_a_vase_or_a_flower_is_the_empty_base_body(self):
  # RunClicksClicked (+194): ToySprite (the Marble Vase imports its table, tests/petz/test_native_marble_vase.py),
  # Sprite_Bowl (the Flowers toy's potted flower) and Sprite_Seed keep 405ce0, a single RET.
  for table in (0x5ab954,0x5ac7a8,0x5b2ae8):self.assertEqual(self.dword(table+0x194),0x405ce0)
  self.assertEqual(self.exe.get_data(0x405ce0-BASE,1),b'\xc3')
  # Only the Paint Can and the Picture Frame have their own.
  self.assertEqual(self.dword(0x5b15e8+0x194),0x49e6a0);self.assertEqual(self.dword(0x5b1998+0x194),0x49f7c0)
 def test_run_clicks_calls_it_once_for_a_right_press(self):
  hits=[a for a,op in self.calls(0x4a7070,1166)if op=='dword ptr [edx + 0x194]'];self.assertEqual(hits,[0x4a71bb])
 def test_first_fill_sets_the_draw_point_then_moves_the_toy_to_the_host(self):
  # Host::InitFillToyz 4c0a80: +2d8, SetDrawPt +38, then the Host's MoveAlpoInside +14.
  self.assertEqual([op for _,op in self.calls(0x4c0a80,206)][-3:],['dword ptr [edx + 0x2d8]','dword ptr [edx + 0x38]','dword ptr [edx + 0x14]'])
  # Host::MoveAlpoInside 4c1c60 is Oberon::MoveAlpoToHost(sprite, this, -1).
  code=self.exe.get_data(0x4c1c60-BASE,23);self.assertEqual(code[4:6],b'\x6a\xff');self.assertEqual(self.calls(0x4c1c60,23),[(0x4c1c6d,'0x4cdf00')])
  # Area::RealExitArea 4af3c0 moves a sprite to a named Area that is not the current one the same way.
  pair=[op for _,op in self.calls(0x4af3c0,556)if op in('0x4ced30','0x4cdf00')];self.assertEqual(pair,['0x4ced30','0x4cdf00'])

if __name__=='__main__':unittest.main()
