import os,struct,hashlib,unittest,re
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class FamilyToyDestructionEvidence(unittest.TestCase):
 def test_full_clock_and_toy_bodies_unwind_and_persistence_children(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));d=Cs(CS_ARCH_X86,CS_MODE_32)
  for a,n,h in [(0x495d00,0x186,'fcb1e94110cf96a75b1e188f5a6fd42f459a09db1820968787410ac2cbfd44ba'),(0x492df0,0x8c,'f668128bcd38a8f240cde94bc7fd05827badf0fd7aa1a675033493d7b4820f8d')]:self.assertEqual(hashlib.sha256(p.get_data(a-0x400000,n)).hexdigest(),h)
  self.assertEqual(struct.unpack('<4I',p.get_data(0x1db748,16)),(0xffffffff,0x597a30,0xffffffff,0x597a3b));self.assertEqual(struct.unpack('<2I',p.get_data(0x1db3f0,8)),(0xffffffff,0x597710))
  for address,target in [(0x597a36,0x492df0),(0x597a41,0x4a6bf0),(0x597713,0x4a6bf0)]:self.assertEqual(next((i.mnemonic,i.op_str) for i in d.disasm(p.get_data(address-0x400000,5),address)),('jmp',hex(target)))
  self.assertEqual(p.get_string_at_rva(0x1ad540),b"%s %d's Physical")
  self.assertEqual(struct.unpack('<I',p.get_data(0x1ad5ac+0x178,4))[0],0x420680)
  self.assertEqual(p.get_data(0x20680,7),bytes.fromhex('8a816a360000c3'))
  code={i.address:(i.mnemonic,i.op_str) for i in d.disasm(p.get_data(0x95d00,0x186),0x495d00)}
  for address,target in [(0x495df5,0x477ab0),(0x495e06,0x477fd0),(0x495e6b,0x4a6bf0)]:self.assertEqual(code[address],('call',hex(target)))
 def test_all_five_module_scalar_wrappers_and_inherited_body_imports(self):
  root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'));exports={x.ordinal:x.address+0x400000 for x in exe.DIRECTORY_ENTRY_EXPORT.symbols};d=Cs(CS_ARCH_X86,CS_MODE_32)
  rows=[('Cuckoo Clock.toy',9376,4592,4640,6,'aa9e1157d4be01ccfea279d6691293cf511fffe12d5e42afecf80635cc79a868'),('White Pillow.toy',9468,5456,5504,148,'9f7c5cc3cc3689c69a3e7c8e83e527f7669115b0c8ddb15fac8982284ed483c3'),('Blue Pillow.toy',9468,5456,5504,148,'9f7c5cc3cc3689c69a3e7c8e83e527f7669115b0c8ddb15fac8982284ed483c3'),('Wool Scratching Post.toy',9372,5104,5152,148,'67e28406de9693739ae6332444282d380b849ca192f6299d1263cfd94cf9e9e8'),('Blue Dog Brush.toy',9372,5168,5216,148,'8a479cfcd7b48a244de5b8fb2fe45531b0b3478640bd205c8054daade892f56e')]
  for name,table,wrapper,body,size,digest in rows:
   p=pefile.PE(str(root/'Resource/Toyz'/name));imports={x.address:x.ordinal for lib in p.DIRECTORY_ENTRY_IMPORT for x in lib.imports};self.assertEqual(struct.unpack('<I',p.get_data(table,4))[0],0x10000000+wrapper);self.assertEqual(hashlib.sha256(p.get_data(body,size)).hexdigest(),digest)
   code=list(d.disasm(p.get_data(wrapper,43),0x10000000+wrapper));self.assertEqual([i.mnemonic for i in code],['push','mov','call','lea','call','test','je','push','call','add','mov','pop','ret']);self.assertEqual(code[2].op_str,hex(0x10000000+body));self.assertEqual(code[3].op_str,'ecx, [esi + '+('0x3ca0' if name.startswith('Cuckoo') else '0x3c68')+']')
   for index,target in [(4,0x4058d0),(8,0x463fe0)]:self.assertEqual(exports[imports[int(code[index].op_str[11:-1],16)]],target)
   targets=[]
   for i in d.disasm(p.get_data(body,size),0x10000000+body):
    match=re.search(r'\[(0x[0-9a-f]+)\]',i.op_str)
    if match and int(match[1],16) in imports:targets.append(exports[imports[int(match[1],16)]])
   self.assertEqual(targets,[0x495d00] if name.startswith('Cuckoo') else [0x5ab954,0x5ab920,0x5ab910,0x5ab900,0x4a6bf0])

 def test_both_pillow_film_deleting_wrappers_and_adjusted_member(self):
  root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'));exports={x.ordinal:x.address+0x400000 for x in exe.DIRECTORY_ENTRY_EXPORT.symbols};d=Cs(CS_ARCH_X86,CS_MODE_32)
  for name in ['White Pillow.toy','Blue Pillow.toy']:
   p=pefile.PE(str(root/'Resource/Toyz'/name));imports={x.address:x.ordinal for lib in p.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
   self.assertEqual(struct.unpack('<I',p.get_data(0x2490,4))[0],0x100012b0)
   self.assertEqual(struct.unpack('<I',p.get_data(0x246c,4))[0],0x100016a0)
   code=[(i.mnemonic,i.op_str) for i in d.disasm(p.get_data(0x12b0,32),0x100012b0)]
   self.assertEqual(code,[('push','esi'),('mov','esi, ecx'),('call','dword ptr [0x10002068]'),('test','byte ptr [esp + 8], 1'),('je','0x100012ca'),('push','esi'),('call','dword ptr [0x10002064]'),('add','esp, 4'),('mov','eax, esi'),('pop','esi'),('ret','4')])
   self.assertEqual(exports[imports[0x10002068]],0x434a70);self.assertEqual(exports[imports[0x10002064]],0x463fe0)
   self.assertEqual([(i.mnemonic,i.op_str) for i in d.disasm(p.get_data(0x16a0,8),0x100016a0)],[('sub','ecx, 8'),('jmp','0x100012b0')])
