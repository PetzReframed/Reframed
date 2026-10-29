"""Original Wild West Area lifecycle and host bodies: full bytes and ownership."""
import hashlib,os,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
BODIES={19792: (319, '8e2652e3de42768a9b8dae593363c4bad32546acc955db59c5f0e9b900dc1d62'), 20112: (182, '75e1a9a00bad8ae39c02ab827d093ba3e54793860e5a6b5e3442b3c8478ca74c'), 20304: (1317, '1e774b3af5bcd59bb6dd90ae1bf3de46df21ef56f030ebfb14c5000be8fc2e95'), 21632: (154, '20c5d2259618a93a9e56db70bf878e6994ad4ba710435e4859778548ee7a3afb'), 22000: (78, '7c8d9a27c0a0949c049c4f0ca23629aed6ff1a3b327488aee3d3175612d5e906'), 24880: (1659, '85947ca091d42bccd85031e52cbefb943a612e8abfe7ae4e4fecb3d4a578f5d7'), 26544: (390, '5025a06f38a8b11d552c2a4114e2323b9cfad96721bb83daf996c892e97cdb99'), 26944: (199, '2e7b165535087fcf980f2613b587193ae4089f7bc9fa316c6f35b16d86d94459'), 27152: (339, 'a0b6f27cd2b151e2e5e1506c5ab660b6fe6b54df2fa08f3136506832f89b2c24'), 27504: (546, '8409e98d1beded9c0f486d5c235a78c83897ed0394dda121f3746be1dea138d4')}
class WildWestLifecycleSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.path=Path(os.environ.get('PETZ_GAME_DIR',r'D:\Others\Petz 5'))/'Resource/Area/Wild West.env'
  if not cls.path.is_file():raise unittest.SkipTest('Original Wild West.env required')
  cls.pe=pefile.PE(str(cls.path));cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def asm(self,r,n=None):return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.pe.get_data(r,n or BODIES[r][0]),0x10000000+r)]
 def test_complete_bodies_and_original_module(self):
  self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(),'8b32f3148700a9857a1351760fe33fa1d34d44b1f9f3ec67a3bfc225bac2018c')
  for r,(n,digest) in BODIES.items():
   with self.subTest(rva=hex(r)):
    raw=self.pe.get_data(r,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),digest);self.assertEqual(list(self.md.disasm(raw,0x10000000+r))[-1].mnemonic,'ret')
 def test_complete_entry_and_host_unwind_maps(self):
  for r,words in [(0xc508,(0xffffffff,0x100080e0,0xffffffff,0x100080eb)),(0xc598,(0xffffffff,0x10008150,0xffffffff,0x1000815d,1,0x1000817a,1,0x10008187,3,0x100081a4,3,0x100081b0,3,0x100081bd,6,0x100081ca)),(0xc5f8,(0xffffffff,0x100081f0))]:
   self.assertEqual(struct.unpack('<'+str(len(words))+'I',self.pe.get_data(r,4*len(words))),words)
  self.assertIn('mov eax, dword ptr [ebp - 0x14]',self.asm(0x80e0,11));self.assertIn('mov eax, dword ptr [ebp - 0x1c]',self.asm(0x80eb,11));self.assertIn('lea ecx, [ebp - 0x18]',self.asm(0x81f0,9));self.assertIn('call 0x10006f10',self.asm(0x81f0,9));self.assertIn('mov dword ptr [esi], 0',self.asm(0x6f10,27))
 def test_entry_children_and_exit_order(self):
  a=self.asm(0x4d50);self.assertIn('sub esp, 0x24',a)
  for op in ['push 0x3c74','call 0x10004320','call dword ptr [edx + 0x2dc]','push 0x3c7c','call 0x10003c30','call dword ptr [edx + 0x2d8]']:self.assertIn(op,a)
  self.assertEqual(a.count('push 0xfa0'),2);d=self.asm(0x4e90);self.assertLess(d.index('mov dword ptr [eax + 0x21c], 0'),d.index('mov dword ptr [ecx + 0xca0], 0'));self.assertLess(d.index('call dword ptr [eax + 0x13c]'),d.index('call dword ptr [0x10009550]'))
 def test_live_imports_signed_tick_mini_game_and_extended_boundary(self):
  a=self.asm(0x5480);self.assertEqual(a.count('call dword ptr [0x100093bc]'),3);self.assertIn('jle 0x1000550e',a);self.assertLess(a.index('call dword ptr [0x10009558]'),a.index('mov ecx, dword ptr [eax + 0x9d4]'));self.assertIn('call 0x10004f50',a)
  b=self.asm(0x55f0);self.assertIn('sub edx, 0x3e8',b);self.assertIn('add edx, 0xc8',b);self.assertIn('sub edx, 0xc8',b)
  c=self.asm(0x4f50);self.assertIn('sub esp, 0xbc',c);self.assertEqual(c.count('call dword ptr [0x10009554]'),7);self.assertEqual(sum('[edx + 0x130]' in x or '[eax + 0x130]' in x for x in c),8)
 def test_host_exact_assets_flags_goals_and_module_reference_destructor(self):
  strings={0xdc0c:b'\\Art\\Sprites\\Area\\WildWest\\',0xdc28:b'ch-westhost.lnz',0xdc38:b'BEvent_Dog_Ch_westhost.txt',0xdc54:b'West DogHostInfo Key',0xdc6c:b'ac-westhost.lnz',0xdc7c:b'BEvent_Cat_Ac_westhost.txt',0xdc98:b'West CatHostInfo Key'}
  for r,value in strings.items():self.assertEqual(self.pe.get_string_at_rva(r),value)
  a=self.asm(0x6130);self.assertIn('sub esp, 0x1c0',a);self.assertIn('push 0x3f3',a);self.assertIn('push 0x3f0',a);self.assertIn('cmp edx, 0x32',a);self.assertIn('push 0x2a',a);self.assertIn('lea ecx, [ebp - 0x158]',a);self.assertIn('call 0x100067b0',a)
  d=self.asm(0x67b0);self.assertIn('sub esp, 0x10',d);self.assertIn('mov dword ptr [ecx], 0x1000b5d8',d);self.assertEqual(sum('0x1000b604' in x for x in d),2)
 def test_clicks_real_empty_vector_and_live_overlay_virtuals(self):
  a=self.asm(0x6b70);self.assertIn('sub esp, 0x3c',a);self.assertLess(a.index('call 0x10006ee0'),a.index('call dword ptr [0x1000959c]'));self.assertIn('call dword ptr [edx + 0x120]',a);self.assertEqual(sum(x.startswith('call dword ptr') and '+ 0x2d8]' in x for x in a),3);self.assertEqual(a.count('mov dword ptr [ebp - 0x18], 0'),3)
if __name__=='__main__':unittest.main()
