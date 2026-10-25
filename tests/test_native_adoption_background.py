import os,unittest,struct
from pathlib import Path
from hashlib import sha256
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original modules')
class BackgroundEvidence(unittest.TestCase):
 def test_original_bodies_and_shared_slots(self):
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Resource/Area/Adoption Center.env'));e=pefile.PE(str(root/'Petz 5.exe'))
  for rva,size,digest in [(4368, 255, 'ae99932010da38084907c8590345741e6edfc97d964920ad1fa8e4d161513ff3'), (7136, 273, '1130bd4d4c418566b386b6d6ddf383e0c31fdbe95b2f058acad6af7ad053301d'), (6768, 361, 'c078c4e9088016d21673216434248384590e631b4fc1213aa1a96f5dbfe2986f'), (9328, 404, '4bbd02a11a7208c0233eb81cd8d2bfacbec70ac749a44aefbdc5fa9b12c61fa6'), (10928, 112, '797ba94372c427fc1024a33337e8493432a5c22ea4da4dd5c267e82816f5cf64')]:self.assertEqual(sha256(p.get_data(rva,size)).hexdigest(),digest)
  exports={x.ordinal:0x400000+x.address for x in e.DIRECTORY_ENTRY_EXPORT.symbols};imports={x.address:exports.get(x.ordinal) for d in p.DIRECTORY_ENTRY_IMPORT for x in d.imports}
  for table in [0x5638,0x59a8]:
   for slot,target in [(0x1f4,0x4a6e00),(0x2c,0x4a8040),(0x1f8,0x4a7f70),(0x1ac,0x4ad580),(0x190,0x4206d0),(0x1c,0x4b2670),(0x1fc,0x4a7e70),(0x200,0x4a7ef0),(0x68,0x420c90)]:
    thunk=struct.unpack('<I',p.get_data(table+slot,4))[0];code=p.get_data(thunk-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(imports[struct.unpack('<I',code[2:])[0]],target)
  self.assertEqual(e.get_data(0xad580,3),b'\xc2\x04\x00')

 def test_filmstrip_deleting_root_and_adjusted_member(self):
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Resource/Area/Adoption Center.env'));e=pefile.PE(str(root/'Petz 5.exe'))
  exports={x.ordinal:0x400000+x.address for x in e.DIRECTORY_ENTRY_EXPORT.symbols};imports={x.address:exports.get(x.ordinal) for d in p.DIRECTORY_ENTRY_IMPORT for x in d.imports}
  self.assertEqual(struct.unpack('<I',p.get_data(0x5948,4))[0],0x10001a50)
  self.assertEqual(struct.unpack('<I',p.get_data(0x5924,4))[0],0x10003b40)
  self.assertEqual(sha256(p.get_data(0x1a50,30)).hexdigest(),'f5b093e4fb46ec6e70ca67273d60f7e2bf3d14eac94584c1b0e9fd2692885e17')
  self.assertEqual(sha256(p.get_data(0x3b40,8)).hexdigest(),'37ecd52faefb1fe78adea11173a81809e48621e8b893e1bdb8593363b5edcd68')
  self.assertEqual(imports[0x1000539c],0x434a70)
  self.assertEqual(imports[0x10005354],0x463fe0)
