import os,unittest,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original modules')
class TargetTypesEvidence(unittest.TestCase):
 def test_bodies_and_exact_exe_module_slots(self):
  root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'));exports={s.ordinal:0x400000+s.address for s in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  self.assertEqual(exe.get_data(0x20b10,21).hex(),'8b4c240485c974088b01ff5010c2040032c0c20400')
  self.assertEqual(exe.get_data(0x20b30,21).hex(),'8b4c240485c974088b01ff501cc2040032c0c20400')
  self.assertEqual(exe.get_data(0xcfdb0,3).hex(),'b001c3');self.assertEqual(exe.get_data(0xb2670,3).hex(),'32c0c3')
  self.assertEqual(exe.get_data(0x20940,7).hex(),'8a8167360000c3')
  for table,pet,toy in [(0x5b7e28,1,0),(0x5b88c0,1,0),(0x5b92d8,1,0),(0x5b5510,0,0),(0x5b7648,0,0),(0x5bbe20,0,0),(0x5b64c8,0,0)]:
   for slot,target in [(0x10,0x4cfdb0 if pet else 0x4b2670),(0x1c,0x4b2670),(0x20,0x4cfdb0 if toy else 0x4b2670),(0x26c,0x420b10),(0x214,0x420940),(0x260,0x4b2670),(0x264,0x4b2670)]:self.assertEqual(struct.unpack('<I',exe.get_data(table+slot-0x400000,4))[0],target)
  for name,table in [('Milk Bottle',0x24dc),('Bone',0x24cc),('Yarn Ball',0x34a0),('Rubber Star Ball',0x249c)]:
   p=pefile.PE(str(root/'Resource/Toyz'/f'{name}.toy'));imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
   for slot,target in [(0x10,0x4b2670),(0x1c,0x4b2670),(0x20,0x4cfdb0),(0x26c,0x420b10),(0x188,0x492cf0),(0x214,0x420940),(0x260,0x4b2670),(0x264,0x4b2670)]:
    pointer=struct.unpack('<I',p.get_data(table+slot,4))[0];code=p.get_data(pointer-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]]],target)

  self.assertEqual(exe.get_data(0x92cf0,5).hex(),'e9eb420100')
  self.assertEqual(exe.get_data(0xa6fe0,8).hex(),'668b8192360000c3')
  self.assertEqual(exe.get_data(0xeadb0,5).hex(),'66b8d300c3')
  self.assertEqual(exe.get_data(0xba690,5).hex(),'66b86400c3')
  for table,target in [(0x5b64c8,0x4ba690),(0x5bbe20,0x4eadb0),(0x5b5510,0x594306),(0x5b7648,0x594306)]:self.assertEqual(struct.unpack('<I',exe.get_data(table+0x188-0x400000,4))[0],target)
