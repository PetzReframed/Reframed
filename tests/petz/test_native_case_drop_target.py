import unittest,os,hashlib,struct
from pathlib import Path
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original modules required')
class CaseDropEvidence(unittest.TestCase):
 def test_complete_bodies_and_module_virtual_targets(self):
  import pefile
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Petz 5.exe'))
  for a,n,digest in [(0x4e20f0,341,'5615564e749983b2dc8617d7a9629974262133e2588c90b5f4e43c7ec22fe80a'),(0x4a8620,185,'951033d085c00108dfdd664524b57904876ae71c9fcb68b32efa2d3aa3a656a4'),(0x4205b0,7,'1384b458d4460f3b095daff3356f309f665b11cccb995f0d3964be50880a1fec'),(0x48d490,56,'5657505f02eaeab2d8653466acc035281552b18f6ac965928ee66a7ddcd52db4')]:self.assertEqual(hashlib.sha256(p.get_data(a-0x400000,n)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<I',p.get_data(0x5ba5c8+0x1a4-0x400000,4))[0],0x4e20f0)
  self.assertIn(b'.?AVArea@@',p.get_data(0x243c98,24));self.assertIn(b'.?AVHost@@',p.get_data(0x23bf30,24))
  exports={x.ordinal:x.address+0x400000 for x in p.DIRECTORY_ENTRY_EXPORT.symbols}
  for name,rva in [('White Pillow.toy',0x24fc),('Blue Pillow.toy',0x24fc),('Blue Dog Brush.toy',0x249c),('Wool Scratching Post.toy',0x249c),('Cuckoo Clock.toy',0x24a0)]:
   module=pefile.PE(str(root/'Resource'/'Toyz'/name));imports={x.address:exports.get(x.ordinal) for d in module.DIRECTORY_ENTRY_IMPORT for x in d.imports}
   for slot,target in [(0x34,0x48d490),(0x144,0x4205b0),(0x210,0x4a8620)]:
    thunk=struct.unpack('<I',module.get_data(rva+slot,4))[0];code=module.get_data(thunk-module.OPTIONAL_HEADER.ImageBase,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(imports[struct.unpack('<I',code[2:])[0]],target)
