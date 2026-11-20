"""Original missing post adjective and the consumer that rejects its -1 default."""
import os, struct, unittest
from pathlib import Path
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32

class ScratchingPostEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.root=Path(os.environ.get('PETZ_GAME_DIR',r'D:\Others\Petz 5'))
  if not (cls.root/'Petz 5.exe').is_file():raise unittest.SkipTest('Original game required')
  cls.exe=pefile.PE(str(cls.root/'Petz 5.exe'));cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def asm(self,pe,rva,size):return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(pe.get_data(rva,size),pe.OPTIONAL_HEADER.ImageBase+rva)]
 def test_both_complete_property_bodies_omit_sharpenability(self):
  for name in ['Burlap Scratching Post','Wool Scratching Post']:
   pe=pefile.PE(str(self.root/'Resource/Toyz'/f'{name}.toy'))
   self.assertEqual(struct.unpack('<I',pe.get_data(0x249c+0x2e4,4))[0],0x10001110)
   code=self.asm(pe,0x1110,257)
   self.assertEqual(code[-1],'ret 8')
   indices=[]
   for i,c in enumerate(code):
    if c.startswith('call dword ptr [') and c.endswith(' + 0x190]'):
     indices.append(next(x for x in reversed(code[:i]) if x.startswith('push ')))
   self.assertEqual(indices,['push 2','push 6','push 7','push 8','push 9','push 0xa','push 0x13','push 0x17','push 0x18','push 0x1a'])
   self.assertEqual(code.count('call edi'),6)
 def test_base_default_and_sharpen_consumer(self):
  base=self.asm(self.exe,0xa6700,1135)
  self.assertIn('lea edi, [esi + 0x3ac4]',base)
  self.assertIn('mov ecx, 0x25',base)
  self.assertIn('or eax, 0xffffffff',base)
  self.assertIn('rep stosd dword ptr es:[edi], eax',base)
  code=self.asm(self.exe,0x174000,500)
  for line in ['push 0x5a','push 0x32','mov dword ptr [eax], 0x23','mov dword ptr [eax], 1','call dword ptr [eax + 0x83c]']:
   self.assertIn(line,code)
 def test_get_all_toys_first_term_is_type_zero_equals_six_not_color_six_equals_zero(self):
  code={i.address:f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.exe.get_data(0xb6530,1034),0x4b6530)}
  # Before the first push, eax points to local+10 (adjective). After it,
  # +14/+18/+1c are adjective/operator/value. The three receivers are the
  # predicate's +10/+1c/+28 vectors, with the changing ESP accounted for.
  expected={0x4b65c5:'push eax',0x4b65ce:'mov dword ptr [esp + 0x1c], 6',0x4b65d6:'mov dword ptr [esp + 0x18], ebx',0x4b65da:'mov dword ptr [esp + 0x14], ebx',0x4b65de:'call 0x4b9240',0x4b65e3:'lea ecx, [esp + 0x14]',0x4b65e8:'lea ecx, [esp + 0x74]',0x4b65ec:'call 0x4b9240',0x4b65f1:'lea edx, [esp + 0x18]',0x4b65f5:'lea ecx, [esp + 0x7c]',0x4b65fa:'call 0x4b9240'}
  for address,line in expected.items():self.assertEqual(code[address],line)
 def test_posts_have_no_ledge_setup_and_sharpen_plan_rejects_null_ledge(self):
  exports={s.ordinal:0x400000+s.address for s in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for name in ['Burlap Scratching Post','Wool Scratching Post']:
   pe=pefile.PE(str(self.root/'Resource/Toyz'/f'{name}.toy'));imports={s.address:exports.get(s.ordinal) for d in pe.DIRECTORY_ENTRY_IMPORT for s in d.imports}
   for slot,target in [(0x1ac,0x4ad580),(0x2e8,0x4098f0)]:
    address=struct.unpack('<I',pe.get_data(0x249c+slot,4))[0];thunk=pe.get_data(address-0x10000000,6)
    self.assertEqual(thunk[:2],b'\xff\x25');self.assertEqual(imports[struct.unpack('<I',thunk[2:])[0]],target)
  self.assertEqual(self.exe.get_data(0xad580,3),bytes.fromhex('c20400'))
  self.assertEqual(self.exe.get_data(0x98f0,1),b'\xc3')
  base=self.asm(self.exe,0xa6700,1135);self.assertIn('mov dword ptr [esi + 0x3678], ebx',base)
  code={i.address:f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.exe.get_data(0x167440,1594),0x567440)}
  for address,line in {0x56753e:'mov eax, dword ptr [eax + 0x3678]',0x567574:'cmp eax, ebp',0x567576:'jne 0x567597',0x567580:'call dword ptr [eax + 0x58]'}.items():self.assertEqual(code[address],line)

if __name__=='__main__':unittest.main()
