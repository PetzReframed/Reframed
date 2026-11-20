import unittest,os,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original modules')
class PetTargetMotionEvidence(unittest.TestCase):
 def test_full_bodies_and_canonical_speed_slots(self):
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Petz 5.exe'));exports={s.ordinal:0x400000+s.address for s in p.DIRECTORY_ENTRY_EXPORT.symbols}
  for a,n,d in[(0x4b5390,243,'26de52f69cfd5a32eeb106ecf7fe3891eca2072ac82edbea00717282776fe695'),(0x4b5710,56,'691c54e8dd6c895bdb7fa1bd368267daba214e987644f04cede1d3b229d1bf1e'),(0x4b5b60,159,'8294c0eb7b665ba15a9f706c54b752aa5113b58d3c91049b944622eb1c34c434')]:self.assertEqual(hashlib.sha256(p.get_data(a-0x400000,n)).hexdigest(),d)
  self.assertEqual(p.get_data(0x20b50,7).hex(),'dd81d03b0000c3')
  for table in[0x5b7e28,0x5b88c0,0x5b92d8]:
   for s,a in[(0x324,0x4b5390),(0x330,0x4b5710),(0x358,0x4b5b60)]:self.assertEqual(struct.unpack('<I',p.get_data(table+s-0x400000,4))[0],a)
  for table in[0x5b7e28,0x5b88c0,0x5b92d8,0x5b5510,0x5b7648,0x5bbe20,0x5b64c8,0x5b7124]:self.assertEqual(struct.unpack('<I',p.get_data(table+0x27c-0x400000,4))[0],0x420b50)
  for name,table in[('Milk Bottle',0x24dc),('Bone',0x24cc),('Yarn Ball',0x34a0),('Rubber Star Ball',0x249c)]:
   module=pefile.PE(str(root/'Resource/Toyz'/f'{name}.toy'));imports={s.address:s.ordinal for d in module.DIRECTORY_ENTRY_IMPORT for s in d.imports};pointer=struct.unpack('<I',module.get_data(table+0x27c,4))[0];code=module.get_data(pointer-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]]],0x420b50)
