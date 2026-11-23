"""Original Dogbed behavior and explicit named P4-to-P5 ABI evidence."""
import hashlib
import os
import struct
import unittest
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
from tools.petz.assets.source import game_file
@unittest.skipUnless(os.environ.get('PETZ4_GAME_DIR') and os.environ.get('PETZ_GAME_DIR'),'Set PETZ4_GAME_DIR and PETZ_GAME_DIR for original evidence')
class DogbedBehaviorSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.toy=pefile.PE(data=game_file('Resource/Toyz/Dogbed.toy').read_bytes())
  cls.p4=pefile.PE(os.path.join(os.environ['PETZ4_GAME_DIR'],'Petz 4.exe'))
  cls.p5=pefile.PE(os.path.join(os.environ['PETZ_GAME_DIR'],'Petz 5.exe'))
  cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def asm(self,p,a,n,base=0x400000):return {i.address:f'{i.mnemonic} {i.op_str}'.strip() for i in self.md.disasm(p.get_data(a-base,n),a)}
 def test_complete_five_bodies_and_original_frames_switch_constants(self):
  self.assertEqual(hashlib.sha256(self.toy.__data__).hexdigest(),'1dbd4854e90debee9b8e0b899f2334ea66e94ab73f0476503538552b179e1ecc')
  for r,n,sha in [(0x1c40,1400,'fa102ed059f80ad92b5e6c148e1be55f0904c2f9c096f4d8864fe0112c5312ed'),(0x21c0,222,'5a696e04e56edd2b592ade625468a1fee422ecc32e7a7c882ea58a96d7b7021d'),(0x22a0,561,'ee4b23eb6798a572ebc6f52ca648c8a38bd3a73c275a8aa03b6b58495dabdef0'),(0x2500,117,'01c1662196e14688fb7a9fb99d178ff78bde1234c9b5ab411c2d7e5460675eaf'),(0x2580,1164,'e3ad1bdc729f76e5b466259e99252e70352d542b792576045fe752c0c1458f4c')]:
   self.assertEqual(hashlib.sha256(self.toy.get_data(r,n)).hexdigest(),sha)
   rows=list(self.md.disasm(self.toy.get_data(r,n),0x10000000+r));self.assertEqual(rows[-1].mnemonic,'ret');self.assertEqual(rows[-1].address+rows[-1].size,0x10000000+r+n)
  for a,n in [(0x10001c55,0x6c),(0x100022a0,12),(0x10002580,16)]:self.assertEqual(self.asm(self.toy,a,6,0x10000000)[a],f'sub esp, {hex(n) if n>=10 else n}')
  self.assertEqual(struct.unpack('<9I',self.toy.get_data(0x24d4,36)),tuple(0x10000000+x for x in [0x22f3,0x2326,0x2326,0x2326,0x2398,0x2326,0x2326,0x240a,0x244a]))
  self.assertEqual(struct.unpack('<ddd',self.toy.get_data(0x4810,24)),(0,5,.5))
  self.assertEqual(self.asm(self.toy,0x10002429,3,0x10000000)[0x10002429],'cmp edx, 0x19')
 def test_every_changed_behavior_slot_resolves_the_same_exported_function(self):
  names=lambda p:{e.address+0x400000:e.name for e in p.DIRECTORY_ENTRY_EXPORT.symbols if e.name}
  e4,e5=names(self.p4),names(self.p5)
  pairs={0x45c:0x47c,0x460:0x480,0x7d8:0x7e8,0x35c:0x358,0x280:0x27c,0x7e0:0x7f0,0x7e4:0x7f4,0x2f0:0x2ec,0x340:0x33c,0x72c:0x740,0x6a4:0x6b8,0x8a4:0x8a8,0x84:0x84,0x8b4:0x8b8,0x818:0x81c,0x484:0x4a0,0x31c:0x318,0x378:0x374,0x174:0x174,0x21c:0x218,0x164:0x164,0x3b4:0x3b0,0x418:0x414,0x3ac:0x3a8,0x90:0x90,0xe8:0xe8,0xf8:0xf8}
  for before,after in pairs.items():self.assertEqual(e4[self.p4.get_dword_at_rva(0x19bc00+before)],e5[self.p5.get_dword_at_rva(0x1b7e28+after)],(hex(before),hex(after)))
 def test_builtin_swat_fallback_is_translated_by_original_named_goal_not_equal_number(self):
  for p,address,switch,swat in [(self.p4,0x547570,98,97),(self.p5,0x54ea30,97,96)]:
   export=next(e for e in p.DIRECTORY_ENTRY_EXPORT.symbols if e.name==b'?Execute@GoalSwitchSprite@@UAEXAAVCharacterSprite@@AAVGoalToken@@@Z')
   self.assertEqual(export.address+0x400000,address)
   code=self.asm(p,address,320)
   self.assertIn(f'mov dword ptr [esi + 0x44], {hex(switch)}',code.values());self.assertIn(f'mov dword ptr [esi + 0x44], {hex(swat)}',code.values())
  self.assertEqual(self.asm(self.toy,0x10002285,5,0x10000000)[0x10002285],'mov eax, 0x61')
 def test_filter_eleven_exception_states_and_state_argument_alias(self):
  self.assertEqual(struct.unpack('<III',self.toy.get_data(0x4d88,12)),(0x19930520,11,0x10004da8))
  expected=[(-1,0x3680),(-1,0x3689),(1,0x3691),(1,0x369a),(3,0x36b1),(-1,0x36da),(-1,0x36e3),(-1,0x36c9),(-1,0x36d2),(-1,0x36eb),(-1,0x36f4)]
  self.assertEqual([struct.unpack('<iI',self.toy.get_data(0x4da8+i*8,8)) for i in range(11)],[(state,0x10000000+address) for state,address in expected])
  state=self.asm(self.toy,0x10002580,1164,0x10000000)
  self.assertEqual(state[0x1000269e],'lea ecx, [esp + 0x24]')
  self.assertEqual(state[0x100026a5],'call dword ptr [eax + 0x484]')
  self.assertEqual(state[0x100026b3],'mov ebp, dword ptr [0x100043f4]')
  self.assertEqual(state[0x100027de],'call ebp')
  self.assertEqual(state[0x10002891],'call dword ptr [edx + 0x174]')
  self.assertEqual(state[0x1000289d],'call dword ptr [eax + 0x21c]')
  self.assertEqual(state[0x100028a9],'call dword ptr [edx + 0x164]')
if __name__=='__main__':unittest.main()
