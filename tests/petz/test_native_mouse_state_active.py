import os,struct,hashlib,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class MouseActiveStateEvidence(unittest.TestCase):
 def test_complete_state_body_children_and_case_unwind(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));data=lambda a,n:p.get_data(a-0x400000,n);d=Cs(CS_ARCH_X86,CS_MODE_32)
  self.assertEqual(hashlib.sha256(data(0x52b770,0x44b)).hexdigest(),'b87acad1c3b5379fddc1026585659f7eadce01c058230982c7427eb3cea10856')
  for slot,target in [(0x470,0x52b770),(0x4a8,0x52e200),(0x94,0x480550),(0xb8,0x480690),(0x84,0x47e820),(0x3a0,0x4b6ee0),(0xb4,0x480650)]:self.assertEqual(struct.unpack('<I',data(0x5b7124+slot,4))[0],target)
  self.assertEqual(struct.unpack('<2I',data(0x5e5cc0,8)),(0xffffffff,0x5a11d0))
  self.assertEqual(next((i.mnemonic,i.op_str) for i in d.disasm(data(0x5a11d3,5),0x5a11d3)),('jmp','0x4acbf0'))
  code={i.address:(i.mnemonic,i.op_str) for i in d.disasm(data(0x52b770,0x44b),0x52b770)}
  for a,target in [(0x52b800,0x4b3c80),(0x52b85b,0x4cdec0),(0x52b886,0x4e0950),(0x52b9bc,0x4826c0),(0x52bb61,0x4cbbd0)]:self.assertEqual(code[a],('call',hex(target)))
