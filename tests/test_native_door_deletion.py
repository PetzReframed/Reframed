import os,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class DoorDeletionEvidence(unittest.TestCase):
 def test_complete_scalar_wrapper_and_exact_inherited_body(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));d=Cs(CS_ARCH_X86,CS_MODE_32)
  self.assertEqual(struct.unpack('<I',p.get_data(0x1bad18,4))[0],0x4e7330)
  self.assertEqual([(i.mnemonic,i.op_str) for i in d.disasm(p.get_data(0xe7330,41),0x4e7330)],[('push','esi'),('mov','esi, ecx'),('call','0x4e85f0'),('lea','ecx, [esi + 0x3c98]'),('call','0x4058d0'),('test','byte ptr [esp + 8], 1'),('je','0x4e7353'),('push','esi'),('call','0x463fe0'),('add','esp, 4'),('mov','eax, esi'),('pop','esi'),('ret','4')])
  self.assertEqual([(i.mnemonic,i.op_str) for i in d.disasm(p.get_data(0xe85f0,5),0x4e85f0)],[('jmp','0x4a6bf0')])
