import os,unittest,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original executable')
class FoodPreferenceEvidence(unittest.TestCase):
 def test_complete_outer_and_switch(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0xfea20,1368)).hexdigest(),'dd78db7865d7b221d0a858aa3d0de137aef3ae92c21c04f94ae3ff638c4f18a9')
  self.assertEqual(struct.unpack('<4I',p.get_data(0xfef68,16)),(0x4febb0,0x4feee3,0x4fec19,0x4feea2))
  for root in [0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',p.get_data(root+0x4dc-0x400000,4))[0],0x4fea20)

 def test_spatial_query_has_identical_native_instructions(self):
  import capstone
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  decoder=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32)
  def normalized(start):
   result=[]
   for ins in decoder.disasm(p.get_data(start-0x400000,359),start):
    operand=ins.op_str
    if ins.mnemonic.startswith('j') and operand.startswith('0x'):
     operand=hex(int(operand,16)-start)
    if ins.mnemonic=='push' and operand in ('0x594cb8','0x594cf8'):operand='equivalent EH handler'
    result.append((ins.mnemonic,operand))
   return result
  self.assertEqual(len(normalized(0x41b990)),127)
  self.assertEqual(normalized(0x41b990),normalized(0x41b6b0))
