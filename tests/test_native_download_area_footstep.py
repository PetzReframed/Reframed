import os,unittest,struct,hashlib
from pathlib import Path
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original resources required')
class FootstepEvidence(unittest.TestCase):
 def test_complete_body_and_family_imports(self):
  import pefile
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Petz 5.exe'));m=pefile.PE(str(root/'Resource/Area/Family Room.env'))
  self.assertEqual(hashlib.sha256(p.get_data(0xb0530,368)).hexdigest(),'8abd6afa841d566cdddc262e7d883c9972540dc1915ca0c978f033f05a31e9a6')
  imports={x.address:x.ordinal for d in m.DIRECTORY_ENTRY_IMPORT for x in d.imports};exports={x.ordinal:x.address+0x400000 for x in p.DIRECTORY_ENTRY_EXPORT.symbols}
  for slot,target in [(0x10c,0x4b0530),(0xbc,0x4afd20),(0x12c,0x4b0d70)]:
   address=struct.unpack('<I',m.get_data(0x73e0+slot,4))[0];code=m.get_data(address-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]]],target)
  self.assertEqual(list(p.get_data(0xb06b8,12)),[0,1,5,5,2,5,5,5,5,5,3,4])
  self.assertEqual(struct.unpack('<I',p.get_data(0x5ba5c8+0x21c-0x400000,4))[0],0x420960)
  self.assertEqual(p.get_data(0x20960,7),bytes.fromhex('8b81383c0000c3'))
