import os,unittest,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class ActionStateEvidence(unittest.TestCase):
 def test_body_and_descriptor(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x104250,0xb1a)).hexdigest(),'0c8a4cd37fc49fe782f3850e195ef69521a0ae42eaf498e9da97bf3defb11107')
  self.assertEqual(struct.unpack('<I',p.get_data(0x1be0f8+4,4))[0],0x504250)
  self.assertEqual(p.get_data(0x69cd0,15),bytes.fromhex('8b442404c7410803000000894174c2'))
  self.assertEqual(struct.unpack('<I',p.get_data(0x1ba5c8+0x2a8,4))[0],0x4a8ce0)
 def test_scratching_post_sound_dispatch_and_complete_selector(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Toyz/Wool Scratching Post.toy'))
  self.assertEqual(struct.unpack('<I',p.get_data(0x249c+0x2a8,4))[0],0x10001220)
  self.assertEqual(hashlib.sha256(p.get_data(0x1220,90)).hexdigest(),'5a31911eb96325b523f5c508b0689baa62f56dc72a79c9524bb2cad25e7ec352')

 def test_event13_infant_default_complete_predicate_and_all_breed_bindings(self):
  from tests.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();audit=NativeBreedStartupValuesTests()
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for address,size,digest in [(0x4cfdf0,11,'aff2ae5d398814da9b2e99b544fe470f85f00824183cc2313077aa27f9131133'),(0x4db1a0,35,'861e308831c20017183858a4367ccd25e829c274f4c1ff1006f2223318223bf3')]:
   self.assertEqual(hashlib.sha256(p.get_data(address-0x400000,size)).hexdigest(),digest)
  self.assertEqual(p.get_data(0x1048c1,21),bytes.fromhex('8b168bceff927c04000084c07507c686894b000001'))
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',p.get_data(table-0x400000+0x47c,4))[0],0x4cfdf0)
  count=0
  for row,module,_ in audit.modules():
   imports={symbol.address:symbol.ordinal for entry in module.DIRECTORY_ENTRY_IMPORT for symbol in entry.imports}
   pointer=struct.unpack('<I',module.get_data(row['vtableRva']+0x47c,4))[0]
   code=module.get_data(pointer-module.OPTIONAL_HEADER.ImageBase,6)
   self.assertEqual(code[:2],bytes.fromhex('ff25'))
   self.assertEqual(audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],0x4cfdf0,row['name']);count+=1
  self.assertEqual(count,32)
