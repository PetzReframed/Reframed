"""Original evidence for the orphaned Surprise lid (see web/native-case-host-add.js).

The lid (Sprite_PLid_W1) is caseable but its LoadInfo flags lack bit 1, the bit
Case Host +14 (Sprite_Case::MoveAlpoInside 4e2560) requires. Cleanup hands every
caseable toy to that gate, so it cannot put a lid away either. The lid's own
cleanup order (3, after the present's 2) is a non-const GetCleanUpOrder at +2ec
that hides, but does not override, AlpoSprite's const one at +1c4, which
CleanUpPlaypen calls.
"""
import struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
ROOT=Path(__file__).resolve().parents[1]
EXE=Path('D:/Others/Petz 5/Petz 5.exe')
md=Cs(CS_ARCH_X86,CS_MODE_32)
class SurpriseLidCase(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  if not EXE.exists():raise unittest.SkipTest('Original Petz 5 executable is not installed')
  cls.exe=pefile.PE(str(EXE));cls.toy=pefile.PE(str(ROOT/'assets/source/Resource/Toyz/Surprise.toy'))
  cls.u=lambda s,a:struct.unpack('<I',s.exe.get_data(a-0x400000,4))[0]
 def asm(self,a,n):return[f'{i.mnemonic} {i.op_str}'.strip()for i in md.disasm(self.exe.get_data(a-0x400000,n),a)]
 def test_lid_load_info_lacks_the_case_bit(self):
  res={}
  for t in self.toy.DIRECTORY_ENTRY_RESOURCE.entries:
   for e in t.directory.entries:
    for l in e.directory.entries:res[(t.id,e.id)]=self.toy.get_data(l.data.struct.OffsetToData,l.data.struct.Size)
  info=res[(10,1003)];flags=[struct.unpack('<I',info[72+i*72:76+i*72])[0]for i in range(4)]
  self.assertEqual(flags,[3,1,1,1]) #present, lid, Bubble Maker, bubble
 def test_case_gate_and_cleanup_route(self):
  self.assertEqual(self.asm(0x4e2560,0x23)[5:9],['mov al, byte ptr [ebx + 0x39a8]','mov dword ptr [esp + 8], edi','test al, 2','je 0x4e26b1'])
  self.assertEqual(self.asm(0x4e26b1,8),['pop edi','xor al, al','pop ebx','pop ecx','ret 8'])
  # CleanUpPlaypen 4e2f70: +144 caseable, +1c4 order, +1bc inside, then Case Host +14.
  calls=[x for x in self.asm(0x4e2f70,450)if x.startswith('call dword ptr [e')]
  self.assertEqual([c.split('+ ')[1]for c in calls if c.split('+ ')[1]in('0x144]','0x1c4]','0x1bc]','0x14]')],['0x144]','0x1c4]','0x1bc]','0x14]'])
  # The lid is caseable: Sprite_PLid 4a0960 sets +365d.
  self.assertIn('mov byte ptr [esi + 0x365d], 1',self.asm(0x4a0960,193))
 def test_intended_cleanup_order_is_a_hiding_virtual(self):
  pres,lid=0x5b2768,0x5b2410
  for table,order in((pres,0x4932b0),(lid,0x4cd1e0)):
   self.assertEqual(self.u(table+0x1c4),0x4206f0);self.assertEqual(self.u(table+0x2ec),order)
  self.assertEqual(self.asm(0x4206f0,7),['mov eax, dword ptr [ecx + 0x3b98]','ret'])
  self.assertEqual(self.exe.get_data(0x4932b0-0x400000,6).hex(),'b802000000c3');self.assertEqual(self.exe.get_data(0x4cd1e0-0x400000,6).hex(),'b803000000c3')
  names={s.name for s in self.exe.DIRECTORY_ENTRY_EXPORT.symbols if s.name}
  for n in(b'?GetCleanUpOrder@AlpoSprite@@UBE?AW4ECleanUpOrder@@XZ',b'?GetCleanUpOrder@Sprite_Pres@@UAE?AW4ECleanUpOrder@@XZ',b'?GetCleanUpOrder@Sprite_PLid@@UAE?AW4ECleanUpOrder@@XZ'):self.assertIn(n,names)
 def test_only_hole_and_cabinet_call_put_stuff_in_shelf(self):
  # Sprite_Pres +1cc PutStuffInShelf 4a10e0 (which keeps the lid) is not on the Case path.
  self.assertEqual(self.u(0x5b2768+0x1cc),0x4a10e0)
  self.assertNotIn('call dword ptr [eax + 0x1cc]',self.asm(0x4e2560,0x160));self.assertNotIn('call dword ptr [edx + 0x1cc]',self.asm(0x4e2560,0x160))
if __name__=='__main__':unittest.main()
