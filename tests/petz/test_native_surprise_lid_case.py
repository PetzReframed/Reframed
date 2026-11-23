"""Original evidence for the orphaned Surprise lid (see web/petz/native-case-host-add.js).

The lid (Sprite_PLid_W1) is caseable but its LoadInfo flags lack bit 1, the bit
Case Host +14 (Sprite_Case::MoveAlpoInside 4e2560) requires. Cleanup hands every
caseable toy to that gate, so it cannot put a lid away either. The lid's own
cleanup order (3, after the present's 2) is a non-const GetCleanUpOrder at +2ec
that hides, but does not override, AlpoSprite's const one at +1c4, which
CleanUpPlaypen calls. The Bubble Maker (Sprite_Bubl_B1) is caseable and
saveable with the same LoadInfo flags, so it has the same gap.
"""
import os,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
from tools.petz.assets.source import game_file
EXE=Path(os.environ.get('PETZ_GAME_DIR',''))/'Petz 5.exe'
md=Cs(CS_ARCH_X86,CS_MODE_32)
class SurpriseLidCase(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  if not EXE.exists():raise unittest.SkipTest('Original Petz 5 executable is not installed')
  cls.exe=pefile.PE(str(EXE));cls.toy=pefile.PE(data=game_file('Resource/Toyz/Surprise.toy').read_bytes())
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
 def test_bubble_maker_is_caseable_and_saveable(self):
  # The Bubble Maker (flags 1, as pinned above) has the lid's gap. GetSprite selector 2
  # publishes Sprite_Bubl_B1 10004980 and sets +365c/+365d/+365e/+3660 to 1 (10002866..1000288b).
  self.assertEqual(self.toy.get_data(0x10002866-0x10000000,0x27).hex(),'b001c78431300100002c49001088865c36000088865d36000088865e360000888660360000eb48')
  # AlpoSprite's constructor makes every sprite saveable (4a68f1); the maker keeps it.
  self.assertEqual(self.exe.get_data(0x4a68f1-0x400000,7).hex(),'c6866a36000001')
  # Its +144/+178/+1c4 are module thunks to the EXE's AlpoSprite getters, by ordinal.
  iat={i.address:i.ordinal for d in self.toy.DIRECTORY_ENTRY_IMPORT if d.dll==b'*invalid*' for i in d.imports}
  exports={s.ordinal:(s.address+0x400000,s.name)for s in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  t=lambda a:struct.unpack('<I',self.toy.get_data(a-0x10000000,4))[0]
  for slot,thunk,ordinal,target,name,body in((0x144,0x1000343e,4230,0x4205b0,b'?GetCaseable@AlpoSprite@@UBE_NXZ','mov al, byte ptr [ecx + 0x365d]'),
    (0x178,0x100033f0,4869,0x420680,b'?GetSaveable@AlpoSprite@@UBE_NXZ','mov al, byte ptr [ecx + 0x366a]'),
    (0x1c4,0x1000337e,4263,0x4206f0,b'?GetCleanUpOrder@AlpoSprite@@UBE?AW4ECleanUpOrder@@XZ','mov eax, dword ptr [ecx + 0x3b98]')):
   self.assertEqual(t(0x10004980+slot),thunk);self.assertEqual(self.toy.get_data(thunk-0x10000000,2).hex(),'ff25')
   self.assertEqual(iat[t(thunk+2)],ordinal);self.assertEqual(exports[ordinal],(target,name));self.assertEqual(self.asm(target,7)[0],body)
  # The Case's drop test (+1a4 4e20f0) asks the same +144, so a dropped maker reaches the gate too.
  self.assertEqual(self.exe.get_data(0x4e2171-0x400000,6).hex(),'ff9244010000')
if __name__=='__main__':unittest.main()
