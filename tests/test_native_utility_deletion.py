import os,unittest,struct
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class UtilityDeletionEvidence(unittest.TestCase):
 def test_scalar_wrapper_and_direct_alpo_body(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));d=Cs(CS_ARCH_X86,CS_MODE_32)
  self.assertEqual(struct.unpack('<I',p.get_data(0x1bbe20,4))[0],0x4eadc0)
  self.assertEqual([(i.mnemonic,i.op_str) for i in d.disasm(p.get_data(0xeadc0,41),0x4eadc0)],[('push','esi'),('mov','esi, ecx'),('call','0x4e85f0'),('lea','ecx, [esi + 0x3c60]'),('call','0x4058d0'),('test','byte ptr [esp + 8], 1'),('je','0x4eade3'),('push','esi'),('call','0x463fe0'),('add','esp, 4'),('mov','eax, esi'),('pop','esi'),('ret','4')])
  self.assertEqual([(i.mnemonic,i.op_str) for i in d.disasm(p.get_data(0xe85f0,5),0x4e85f0)],[('jmp','0x4a6bf0')])

 def test_hart_displaced_head_and_all_lair_import_equivalence(self):
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Petz 5.exe'));d=Cs(CS_ARCH_X86,CS_MODE_32)
  code=[(i.mnemonic,i.op_str) for i in d.disasm(p.get_data(0xe85c0,41),0x4e85c0)]
  self.assertEqual(code,[('push','esi'),('mov','esi, ecx'),('call','0x4e85f0'),('lea','ecx, [esi + 0x3f80]'),('call','0x4058d0'),('test','byte ptr [esp + 8], 1'),('je','0x4e85e3'),('push','esi'),('call','0x463fe0'),('add','esp, 4'),('mov','eax, esi'),('pop','esi'),('ret','4')])
  self.assertEqual(struct.unpack('<I',p.get_data(0x1bb3d8,4))[0],0x4e85c0);self.assertEqual(struct.unpack('<I',p.get_data(0x1b0ac0,4))[0],0x4eadc0)
  exports={x.ordinal:x.address+0x400000 for x in p.DIRECTORY_ENTRY_EXPORT.symbols}
  for name,table,wrapper,body,head,free in [('Family Room.env',0x7544,0x3ac0,0x10006558,0x10006334,0x10006344),('Editor.env',0x1eaac,0x4dc0,0x1001d534,0x1001d4bc,0x1001d1ac)]:
   module=pefile.PE(str(root/'Resource/Area'/name));imports={x.address:x.ordinal for lib in module.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
   self.assertEqual(struct.unpack('<I',module.get_data(table,4))[0],0x10000000+wrapper)
   code=[(i.mnemonic,i.op_str) for i in d.disasm(module.get_data(wrapper,44),0x10000000+wrapper)]
   self.assertEqual(code,[('push','esi'),('mov','esi, ecx'),('call',f'dword ptr [{hex(body)}]'),('lea','ecx, [esi + 0x3c60]'),('call',f'dword ptr [{hex(head)}]'),('test','byte ptr [esp + 8], 1'),('je',hex(0x10000000+wrapper+38)),('push','esi'),('call',f'dword ptr [{hex(free)}]'),('add','esp, 4'),('mov','eax, esi'),('pop','esi'),('ret','4')])
   self.assertEqual([exports[imports[x]] for x in [body,head,free]],[0x4e85f0,0x4058d0,0x463fe0])
