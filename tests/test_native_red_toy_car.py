"""Read-only complete Red Toy Car bodies and source-level ownership/behavior contracts."""
import hashlib,os,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
BODIES=[['0x1110', 390, '4763a6d5dcb08be1f8421d01419e7fd5749d35f86bcb123c37e1e22e63ffd003'], ['0x12a0', 7, '6b411b8dfbf94095155a1fac97353a1aa0d23527829f6dc72a62e6627ce76953'], ['0x12b0', 32, '1ef89401ec95e59700558ff0b415c6892d4c2aa1a49b27ba999e114c10a0b10c'], ['0x12d0', 43, '2ed2e666d02992452fb171d8eb5a62a506f6a66e442bc357ff76f45935a20fe5'], ['0x1300', 438, 'af11fbfb455e0042633ca2e8364ef3f7e5f2aefaf098ad2d3d6ff89466568cf5'], ['0x14c0', 27, 'c075dd21cb8d9b71890a281811cb4895de1dddc9429333df70f6116f25270577'], ['0x14e0', 375, 'edfb71959b1ef2967d50a6bd71bc937339bbe2045da5b59ee41961b1126d9bbe'], ['0x1660', 233, '304f9cf34959f3952304cb895bfc8e315500d15532587000497440a7d8d097f0'], ['0x1750', 4108, '2736abf70a4295c135c21c0ba5374721c57e13583dd047b7700f5e309982952b'], ['0x2760', 66, '212c628d310287122e535122af1ad57861325891ee27015af0832d9cd675758a'], ['0x27b0', 265, '61ffdb92b42aeba1ded521fb6de2dcd8d2285d1fea8eb568814789d0154efc64'], ['0x28c0', 119, '682f7c13e6395d7621e03d233d282a142dbabe2372aee2bb786bb539c587328c'], ['0x2940', 796, '8ed1cfc445b2a2a2488a93ea8b9b2b42ba2f64b611185297d9bcb0029f5059fe'], ['0x2c60', 214, '4c06e89f1a58dca61c6cca94312c2f7829791f73cd36bc40850086601919f04b'], ['0x2d40', 29, 'edaaee116458b3ae6f8f6691ea777499a2d9f04746bc4d1d004ea797092cd619'], ['0x2d60', 1264, '6ab1ad2dd62ff1b750146d5e3d5094e0c36711d38cc963219f30d1bee201fffb'], ['0x3250', 62, '0239a27e736da166e2ef82202cd143b55476928ace1cf5af65124b95052e800a'], ['0x3290', 44, 'e96efe9d8f9cf67d97d4dee403a01c01adc39dd04d885af49bf84ad2eab0ae8d'], ['0x32c0', 180, '4b95b8f14627d367518b3fa731a7fcd27d5efc1cf33a939173f666110acff8ce'], ['0x3380', 32, '23f627682603c478297d8edfff9ed636cbcb02590ef3cca1adbfad3ee4906c09'], ['0x33a0', 33, '22c14f54681c7bfd47c773d739df883f43fc6536c6c4f9c7ae2f44b5e85104d2']]

class RedToyCarSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  game=Path(os.environ.get('PETZ_GAME_DIR',r'D:\Others\Petz 5'))
  raw=(game/'Resource/Toyz/Red Toy Car.toy').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='cdaca94d8bccde4f2055711ab482f49fef064986ba6498aec8a0c60fa7f5da5e'
  exe=(game/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(exe).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw);cls.exe=pefile.PE(data=exe);cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
  exports={s.ordinal:0x400000+s.address for s in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  cls.imports={i.address:exports.get(i.ordinal) for m in cls.pe.DIRECTORY_ENTRY_IMPORT for i in m.imports}
 def asm(self,a,n):return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.pe.get_data(a,n),0x10000000+a)]
 def test_complete_bodies_include_all_branches_and_inline_switch_tables(self):
  for address,size,digest in BODIES:
   with self.subTest(address=address):self.assertEqual(hashlib.sha256(self.pe.get_data(int(address,16),size)).hexdigest(),digest)
 def test_every_primary_and_host_slot(self):
  own={0:0x12d0,0x198:0x2760,0x19c:0x27b0,0x200:0x2d40,0x27c:0x12a0,0x2a8:0x2c60,0x2bc:0x1660,0x2e4:0x14e0,0x2ec:0x28c0,0x2f0:0x2940,0x2f4:0x12b0,0x2f8:0x2d60,0x2fc:0x3250}
  for table,size,base in [(0x54f8,0x300,0x5ab954),(0x54c4,0x30,0x5ab920)]:
   for slot in range(0,size,4):
    address=struct.unpack('<I',self.pe.get_data(table+slot,4))[0]
    thunk=self.pe.get_data(address-0x10000000,6)
    if thunk[:2]==b'\xff\x25':address=self.imports[struct.unpack('<I',thunk[2:])[0]]
    expected=0x10001750 if table==0x54c4 and slot==8 else 0x10000000+own[slot] if table==0x54f8 and slot in own else struct.unpack('<I',self.exe.get_data(base+slot-0x400000,4))[0]
    self.assertEqual(address,expected,(hex(table),hex(slot)))
 def test_factory_and_owned_goal_vector_lifetime(self):
  factory=self.asm(0x32c0,158);self.assertIn('push 0x3cbc',factory);self.assertIn('call 0x10001110',factory)
  ctor=self.asm(0x1110,390);self.assertIn('sub esp, 8',ctor);self.assertIn('lea eax, [esi + 0x3cb0]',ctor)
  for at in ['0x3c78','0x3c7c','0x3c80']:self.assertIn(f'mov dword ptr [esi + {at}], ebx',ctor)
  self.assertLess(ctor.index('mov dword ptr [esi + 0x3c78], eax'),ctor.index('mov dword ptr [esi], 0x100054f8'))
  dtor=self.asm(0x1300,438);self.assertIn('sub esp, 0x104',dtor)
  self.assertLess(dtor.index('mov eax, dword ptr [esi + 0x3c78]'),dtor.index('mov ecx, dword ptr [esi + 0x3c60]'))
  self.assertIn('mov dword ptr [esi + 0x3c78], 0',dtor)
  wrapper=self.asm(0x12d0,43);self.assertLess(wrapper.index('call 0x10001300'),wrapper.index('lea ecx, [esi + 0x3cb0]'))
 def test_original_beep_writer_and_reader_use_different_exact_keys(self):
  self.assertEqual(self.pe.get_data(0x76b0,16).split(b'\0')[0],b"%s %d's Beep")
  self.assertEqual(self.pe.get_data(0x76c0,16).split(b'\0')[0],b"%d's Beep")
  saved=self.asm(0x1300,438);loaded=self.asm(0x14e0,375)
  self.assertIn('push 0x100076b0',saved);self.assertIn('lea ecx, [esi + 0x3696]',saved)
  self.assertIn('push 0x100076c0',loaded);self.assertIn('lea edx, [esi + 0x3c74]',loaded)
  self.assertIn('movsx eax, word ptr [esi + 0x3694]',saved);self.assertIn('movsx eax, word ptr [esi + 0x3694]',loaded)
 def test_constant_speed_alignment_and_physics_read_actual_shell_rectangle(self):
  self.assertEqual(struct.unpack('<d',self.pe.get_data(0x5808,8))[0],10)
  self.assertEqual(self.asm(0x12a0,7),['fld qword ptr [0x10005808]','ret '])
  alignment=self.asm(0x12b0,32);self.assertIn('mov byte ptr [ecx + 0x3c9c], 0',alignment)
  physics=self.asm(0x1660,233)
  self.assertIn('mov ebp, dword ptr [eax + 0x2ac]',physics)
  self.assertIn('mov ecx, dword ptr [eax + 0x2b4]',physics)
  self.assertIn('mov edx, dword ptr [eax + 0x2b8]',physics)
  self.assertIn('call dword ptr [ebx + 0xc4]',physics)

if __name__=='__main__':unittest.main()
