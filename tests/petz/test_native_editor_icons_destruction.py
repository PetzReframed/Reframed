import os,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class EditorIconsDestructionEvidence(unittest.TestCase):
 def test_full_scalar_wrapper_adjustor_and_original_imports(self):
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Resource/Area/Editor.env'));exe=pefile.PE(str(root/'Petz 5.exe'))
  for table,target in [(0x1f130,0x100056d0),(0x1f10c,0x10019b40)]:self.assertEqual(struct.unpack('<I',p.get_data(table,4))[0],target)
  d=Cs(CS_ARCH_X86,CS_MODE_32);code=[(i.mnemonic,i.op_str) for i in d.disasm(p.get_data(0x56d0,32),0x100056d0)]
  self.assertEqual(code,[('push','esi'),('mov','esi, ecx'),('call','dword ptr [0x1001d580]'),('test','byte ptr [esp + 8], 1'),('je','0x100056ea'),('push','esi'),('call','dword ptr [0x1001d1ac]'),('add','esp, 4'),('mov','eax, esi'),('pop','esi'),('ret','4')])
  self.assertEqual([(i.mnemonic,i.op_str) for i in d.disasm(p.get_data(0x19b40,8),0x10019b40)],[('sub','ecx, 8'),('jmp','0x100056d0')])
  imports={x.address:x.ordinal for lib in p.DIRECTORY_ENTRY_IMPORT for x in lib.imports};exports={x.ordinal:x.address+0x400000 for x in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  self.assertEqual(exports[imports[0x1001d580]],0x434a70);self.assertEqual(exports[imports[0x1001d1ac]],0x463fe0)
