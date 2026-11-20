import os,struct,hashlib,re,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class AdoptionToyDestructionEvidence(unittest.TestCase):
 def test_edible_complete_body_and_both_unwind_states(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));d=Cs(CS_ARCH_X86,CS_MODE_32)
  self.assertEqual(hashlib.sha256(p.get_data(0xec0e0,0xdd)).hexdigest(),'57f106957358e0f5fd166aba33851f7b7fdf2967b84801168ce1432fdbce2216')
  self.assertEqual(struct.unpack('<4I',p.get_data(0x1e02e8,16)),(0xffffffff,0x59c290,0xffffffff,0x59c298))
  for a,target in [(0x59c293,0x492df0),(0x59c29b,0x4a6bf0)]:self.assertEqual(next((i.mnemonic,i.op_str) for i in d.disasm(p.get_data(a-0x400000,5),a)),('jmp',hex(target)))
  self.assertEqual(struct.unpack('<I',p.get_data(0x1aa4a0,4))[0],0x46dbd0)
 def test_all_four_module_wrappers_and_complete_inherited_bodies(self):
  root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'));exports={x.ordinal:x.address+0x400000 for x in exe.DIRECTORY_ENTRY_EXPORT.symbols};d=Cs(CS_ARCH_X86,CS_MODE_32)
  rows=[('Milk Bottle',0x24dc,0x14a0,0x14d0,6,0x3ca8,'d1c6d7b95217101fc3a6c7df34fd0aaeb509706cecd1928cf3432ee7f43c8ea0'),('Bone',0x24cc,0x1420,0x1450,6,0x3ca8,'1763b9d632ff61afa5e73e157e1b62a138bf4b65aa1bc263f189c73c5cfb1c5a'),('Rubber Star Ball',0x249c,0x14c0,0x14f0,0x95,0x3c70,'9892322fea01b4b7cdc8f4da57b04de74ac4a0f808eff96c171c183009e5ca4c'),('Yarn Ball',0x34a0,0x1200,0x1230,0x95,0x3cd0,'fb4171c90b58a98582f35b58bbe186eb60ee6f95a10f59e8b620f4e803a0d077'),('Auto-Rolling Ball',0x4530,0x1320,0x1350,6,0x3d10,'35f986a7ba3c97b21b97b26bfabf638e86d691d357b04c9f98a14c0c48550401')]
  for name,table,wrapper,body,size,head,digest in rows:
   p=pefile.PE(str(root/'Resource/Toyz'/(name+'.toy')));imports={x.address:x.ordinal for lib in p.DIRECTORY_ENTRY_IMPORT for x in lib.imports};self.assertEqual(struct.unpack('<I',p.get_data(table,4))[0],0x10000000+wrapper);self.assertEqual(hashlib.sha256(p.get_data(body,size)).hexdigest(),digest)
   code=list(d.disasm(p.get_data(wrapper,43),0x10000000+wrapper));self.assertEqual([i.mnemonic for i in code],['push','mov','call','lea','call','test','je','push','call','add','mov','pop','ret']);self.assertEqual(code[2].op_str,hex(0x10000000+body));self.assertEqual(code[3].op_str,'ecx, [esi + '+hex(head)+']')
   for index,target in [(4,0x4058d0),(8,0x463fe0)]:self.assertEqual(exports[imports[int(code[index].op_str[11:-1],16)]],target)
   targets=[]
   for i in d.disasm(p.get_data(body,size),0x10000000+body):
    match=re.search(r'\[(0x[0-9a-f]+)\]',i.op_str)
    if match and int(match[1],16) in imports:targets.append(exports[imports[int(match[1],16)]])
   self.assertEqual(targets,[0x4ec0e0] if size==6 else [0x5ab954,0x5ab920,0x5ab910,0x5ab900,0x4a6bf0])

 def test_ball_single_unwind_state_retires_alpo_without_repeating_film(self):
  root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'));exports={x.ordinal:x.address+0x400000 for x in exe.DIRECTORY_ENTRY_EXPORT.symbols};d=Cs(CS_ARCH_X86,CS_MODE_32)
  for name,handler,info,mapping,thunk,iat in [('Rubber Star Ball',0x1d39,0x29e8,0x2a08,0x1d30,0x2378),('Yarn Ball',0x2649,0x3a20,0x3a40,0x2640,0x3358)]:
   p=pefile.PE(str(root/'Resource/Toyz'/(name+'.toy')));imports={x.address:x.ordinal for lib in p.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
   self.assertEqual(next((i.mnemonic,i.op_str) for i in d.disasm(p.get_data(handler,5),0x10000000+handler)),('mov','eax, '+hex(0x10000000+info)))
   self.assertEqual(struct.unpack('<8I',p.get_data(info,32)),(0x19930520,1,0x10000000+mapping,0,0,0,0,0))
   self.assertEqual(struct.unpack('<2I',p.get_data(mapping,8)),(0xffffffff,0x10000000+thunk))
   self.assertEqual([(i.mnemonic,i.op_str) for i in d.disasm(p.get_data(thunk,9),0x10000000+thunk)],[('mov','ecx, dword ptr [ebp - 0x10]'),('jmp','dword ptr ['+hex(0x10000000+iat)+']')])
   self.assertEqual(exports[imports[0x10000000+iat]],0x4a6bf0)
