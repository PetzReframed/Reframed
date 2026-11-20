"""Read-only exact Wild West Area construction, ownership and initial contents."""
import hashlib,os,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
BODIES={18832: (408, '802bdd61c291c768cdb1627c031463bebe22f8832c1b8e76025478cde74a53e7'), 19280: (91, '5333f38879fbe7abc9d7e0e8274153fc3a35ec2b9d2762c323b23ff80289fa22'), 19376: (406, '60d31d6e11040a98d3eedb19079bfab3068d40770ea968d046a9a8c45e5b54e8'), 21792: (202, 'd91a73975bafbd10d38b6f82b4ed3d03272c7821155669384a06d8febd61c8d1'), 22080: (619, '15e261373c1c3cb99e67341e2bca21d3de702dd3e88a63445c407902f60109e8'), 22704: (47, 'f5d108636260efe1144256791e0c90feadaf0385e6226001fa9b85646ada7d16'), 28112: (167, '26a16939eddf9431b69fecc62f6b5ff3590d185e558fa5a43803ddc2874140fd'), 29104: (88, '32028c239174bef0769ead507c8d61883fd8c402e16ab3fd1567805a50f469f9')}
class WildWestAreaSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.path=Path(os.environ.get('PETZ_GAME_DIR',r'D:\Others\Petz 5'))/'Resource/Area/Wild West.env'
  if not cls.path.is_file():raise unittest.SkipTest('Original Wild West.env required')
  cls.pe=pefile.PE(str(cls.path));cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def asm(self,rva):return [f'{x.mnemonic} {x.op_str}' for x in self.md.disasm(self.pe.get_data(rva,BODIES[rva][0]),0x10000000+rva)]
 def word(self,rva):return struct.unpack('<I',self.pe.get_data(rva,4))[0]
 def test_complete_bodies_and_exports(self):
  self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(),'8b32f3148700a9857a1351760fe33fa1d34d44b1f9f3ec67a3bfc225bac2018c')
  for rva,(size,digest) in BODIES.items():
   with self.subTest(rva=hex(rva)):
    raw=self.pe.get_data(rva,size);self.assertEqual(hashlib.sha256(raw).hexdigest(),digest);self.assertEqual(list(self.md.disasm(raw,0x10000000+rva))[-1].mnemonic,'ret')
  self.assertEqual({x.name:x.address for x in self.pe.DIRECTORY_ENTRY_EXPORT.symbols},{b'GetDLLVersion':0x6f00,b'GetFilmstrip':0x6eb0,b'GetLoadInfo':0x6da0,b'GetSprite':0x6dd0})
 def test_canonical_tables_moved_head_and_owned_pointer_layout(self):
  self.assertEqual(struct.unpack('<iI',self.pe.get_data(0xb5e8,8)),(-4,0xca0))
  a=self.asm(0x4990)
  for text in ['add ecx, 0xca4','mov dword ptr [ecx], 0x1000b494','mov dword ptr [edx + 0xae8], 0x1000b488','mov dword ptr [eax + 0xc18], 0x1000b478','mov byte ptr [eax + 0x9d8], 1','mov dword ptr [ecx + 0xae0], 5']:self.assertIn(text,a)
  for slot,body in [(0x30,0x5640),(0xf4,0x5520),(0x8c,0x58e0),(0x90,0x5e40),(0x138,0x6130),(0x13c,0x6a10)]:self.assertEqual(self.word(0xb494+slot),0x10000000+body)
  self.assertEqual(self.word(0xb488),0x10004b50);self.assertEqual(self.word(0xb5f4+8),0x100058b0)
 def test_full_destructor_native_unwind_and_temporary_separation(self):
  a=self.asm(0x4bb0);self.assertLess(a.index('cmp dword ptr [ecx - 0x8cc], 0'),a.index('cmp dword ptr [edx + 0x1b8], 0'))
  self.assertIn('add ecx, 0x184',a);self.assertIn('call dword ptr [0x10009548]',a)
  self.assertEqual(struct.unpack('<IIII',self.pe.get_data(0xc4d8,16)),(0xffffffff,0x100080b0,0,0x100080ba))
  wrapper=self.asm(0x4b50);self.assertLess(wrapper.index('call 0x10004bb0'),wrapper.index('call dword ptr [0x10009354]'));self.assertIn('add ecx, 0xca4',wrapper)
 def test_initialization_exact_ledge_regions_and_pending_unwind(self):
  a=self.asm(0x5640)
  for x in ['sub esp, 0x6c','call dword ptr [0x10009568]','push 0x30','mov dword ptr [ebp - 0x28], 0x4b','mov dword ptr [ebp - 0x24], 0x17c','mov dword ptr [ebp - 0x20], 0x12c','mov dword ptr [ebp - 0x1c], 0x2b2','mov dword ptr [ecx], 0x1000b5f4','call 0x100071b0','mov byte ptr [eax + 0xc84], 0']:self.assertIn(x,a)
  self.assertEqual(struct.unpack('<II',self.pe.get_data(0xc538,8)),(0xffffffff,0x10008100))
  regions=self.asm(0x5520);self.assertEqual(regions.count('call dword ptr [0x1000955c]'),3);self.assertIn('sub esp, 0x40',regions)
  reserve=self.asm(0x71b0);self.assertLess(reserve.index('mov dword ptr [esi + 8], eax'),reserve.index('call dword ptr [0x100095ac]'));self.assertIn('call dword ptr [0x100095b0]',reserve)
if __name__=='__main__':unittest.main()
