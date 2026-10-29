"""Original-only Wild West entry spawns, first fill and asymmetric cleanup."""
import hashlib,os,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
BODIES={0x58e0:(1364,'27254305395caf5522559a616dbef8d353230021fe0eb4733f04d758c7a3382d'),0x5e40:(406,'449a62e600fbca4506ba48a7cb2e85d646c044f78cce876be0569ca0518d7028'),0x5fe0:(333,'98bd9c649a30e30637ef6db0d0957985191f96560376012cc12888433e7868f2')}
class WildWestRoomContentsSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.path=Path(os.environ.get('PETZ_GAME_DIR',r'D:\Others\Petz 5'))/'Resource/Area/Wild West.env'
  if not cls.path.is_file():raise unittest.SkipTest('Original Wild West.env required')
  cls.pe=pefile.PE(str(cls.path));cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def asm(self,rva):return [f'{x.mnemonic} {x.op_str}' for x in self.md.disasm(self.pe.get_data(rva,BODIES[rva][0]),0x10000000+rva)]
 def test_complete_bodies_and_three_constructor_only_unwind_states(self):
  self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(),'8b32f3148700a9857a1351760fe33fa1d34d44b1f9f3ec67a3bfc225bac2018c')
  for r,(n,d) in BODIES.items():
   self.assertEqual(hashlib.sha256(self.pe.get_data(r,n)).hexdigest(),d);self.assertEqual(list(self.md.disasm(self.pe.get_data(r,n),0x10000000+r))[-1].mnemonic,'ret')
  self.assertEqual(struct.unpack('<6I',self.pe.get_data(0xc560,24)),(0xffffffff,0x10008120,0xffffffff,0x1000812b,0xffffffff,0x10008136))
  for r,offset in [(0x8120,0x48),(0x812b,0x50),(0x8136,0x60)]:
   a=[f'{x.mnemonic} {x.op_str}' for x in self.md.disasm(self.pe.get_data(r,11),0x10000000+r)];self.assertEqual(a[0],f'mov eax, dword ptr [ebp - 0x{offset:x}]');self.assertIn('call 0x10006ef0',a)
 def test_initial_temporary_objects_conditional_draws_and_live_imports(self):
  a=self.asm(0x58e0)
  for text in ['sub esp, 0xc8','push 0x3c84','call 0x10002260','push 0x3c74','call 0x10002ea0','push 0x402c','call 0x10003430','cmp edx, 5','call 0x10002520','call 0x10003000','call 0x100036c0']:self.assertIn(text,a)
  self.assertEqual(a.count('call dword ptr [0x10009008]'),8);self.assertEqual(a.count('cmp edx, 0xa'),2)
  self.assertEqual(a.count('call dword ptr [0x100093dc]'),3)
  paths=[]
  for i in range(4):
   r=struct.unpack('<I',self.pe.get_data(0xd144+i*4,4))[0]-0x10000000;paths.append(self.pe.get_string_at_rva(r).decode())
  self.assertEqual(paths,[f'\\Resource\\Toyz\\{n}.toy' for n in ['Longhorn Skull','Arrowhead','Fossil','Rattlesnake Tail']])
  self.assertIn('call dword ptr [edx + 0x2d8]',a);self.assertIn('call dword ptr [edx + 0x38]',a)
 def test_cleanup_retains_exported_toy_poster_slot_and_tumbleweed(self):
  a=self.asm(0x5e40);self.assertIn('sub esp, 0x44',a)
  self.assertIn('push 0x1000db78',a);self.assertIn('push 0x1000d500',a)
  self.assertIn('cmp eax, dword ptr [ebp - 0x34]',a);self.assertIn('mov dword ptr [eax + 0xc90], 0',a)
  self.assertTrue(any('+ 0xc94]' in x for x in a));self.assertFalse(any('+ 0xc94], 0' in x and x.startswith('mov ') for x in a));self.assertFalse(any('0xc9c' in x for x in a))
 def test_first_fill_explicit_byte_and_native_placement_order(self):
  a=self.asm(0x5fe0);self.assertIn('sub esp, 0x5c',a);self.assertIn('and edx, 0xff',a)
  self.assertEqual(a.count('call dword ptr [0x10009008]'),2);self.assertIn('call dword ptr [eax + 0x20]',a)
  self.assertEqual(self.pe.get_string_at_rva(0xdc00),b'Bird Feeder')
  self.assertLess(a.index('mov dword ptr [ebp - 0x44], eax'),a.index('call dword ptr [0x10009008]'))
  self.assertLess(a.index('idiv dword ptr [ebp - 0x44]'),a.index('idiv dword ptr [ebp - 0x4c]'))
if __name__=='__main__':unittest.main()
