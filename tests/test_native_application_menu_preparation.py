import os,struct,hashlib,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class ApplicationMenuPreparationEvidence(unittest.TestCase):
 def test_complete_menu_body_import_and_scene_literal(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));data=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(data(0x4045c0,237)).hexdigest(),'7bed8d86b0b23873d65fce2aae00604a4dc2ca72f8e78ce2a63fb94342211870')
  imports={x.address:x.name for lib in p.DIRECTORY_ENTRY_IMPORT for x in lib.imports};self.assertEqual(imports[0x5a751c],b'EnableMenuItem');self.assertEqual(p.get_string_at_rva(0x23ac10),b'Adoption Center')
  for table,target in [(0x5b590c,0x4cfdb0),(0x5b5a7c,0x4cfdb0),(0x5b7c54,0x4b2670)]:self.assertEqual(struct.unpack('<I',data(table+0xdc,4))[0],target)
  self.assertEqual(data(0x4cfdb0,3),bytes.fromhex('b001c3'));self.assertEqual(data(0x4b2670,3),bytes.fromhex('32c0c3'))
 def test_three_original_area_module_scene_permission_slots(self):
  root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'));exports={x.ordinal:x.address+0x400000 for x in exe.DIRECTORY_ENTRY_EXPORT.symbols};d=Cs(CS_ARCH_X86,CS_MODE_32)
  for name,table,target,iat in [('Family Room.env',0x73e0,0x5498,0x10006470),('Editor.env',0x202dc,0x1a7fe,0x1001d620),('Adoption Center.env',0x5cc0,0x2710,None)]:
   p=pefile.PE(str(root/'Resource/Area'/name));self.assertEqual(struct.unpack('<I',p.get_data(table+0xdc,4))[0],0x10000000+target)
   if iat is None:self.assertEqual(p.get_data(target,3),bytes.fromhex('32c0c3'))
   else:
    imports={x.address:x.ordinal for lib in p.DIRECTORY_ENTRY_IMPORT for x in lib.imports};self.assertEqual(exports[imports[iat]],0x4cfdb0);self.assertEqual(next((i.mnemonic,i.op_str) for i in d.disasm(p.get_data(target,6),0x10000000+target)),('jmp','dword ptr ['+hex(iat)+']'))
