import unittest,os,hashlib,struct
from pathlib import Path
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original Family Room required')
class FamilyBackgroundEvidence(unittest.TestCase):
 def test_full_coordinator_constructors_and_table_layouts(self):
  import pefile
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource'/'Area'/'Family Room.env'))
  for rva,size,digest in [(15872, 723, '8d1f853f60799b76d5f9be059bf54c7b4ec2273e2706405e2975c4c5377ee0d8'), (5584, 291, '14765602091fff98da4bb513f6c679457a1a1ffd265383755ac835b004d28b9b'), (10576, 218, 'dd19400ebda7f31a07096d93fd06cd41386b1514904a44b0e93f6aee2c2e9548'), (4368, 224, '9dc800f37206e9e9b25f8509b6e360afa3b481174003e731a5ce93e0686e37f9')]:self.assertEqual(hashlib.sha256(p.get_data(rva,size)).hexdigest(),digest)
  for rva,head in [(0x6cf8,0x3c90),(0x7064,0x3c68),(0x6984,0x3c88),(0x73a8,0x3c60)]:self.assertEqual(struct.unpack('<2i',p.get_data(rva,8)),(-0x130,head-0x130))
  for root,init in [(0x6a14,0x1820),(0x6d80,0x2b50),(0x66a0,0x12a0),(0x70c4,0x3260)]:self.assertEqual(struct.unpack('<I',p.get_data(root+0x2d8,4))[0],0x10000000+init)
  self.assertEqual(p.get_data(0x9a00,5),b'Rain\0');self.assertEqual(p.get_data(0x9a08,5),b'Snow\0')

 def test_fire_initializer_complete_body_and_core_virtual_imports(self):
  import pefile
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();audit=NativeBreedStartupValuesTests();p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource'/'Area'/'Family Room.env'))
  self.assertEqual(hashlib.sha256(p.get_data(0x1820,392)).hexdigest(),'81f94f9926d831493fdc68936e92504370d23460df5f26c1b77e039d164cfc8f')
  imports={x.address:x.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for x in d.imports}
  for root in [0x6a14,0x6d80,0x66a0,0x70c4]:
   for slot,target in [(0x10,0x4b2670),(0x1f4,0x4a6e00),(0x2c,0x4a8040),(0x68,0x420c90),(0x1fc,0x4a7e70),(0x190,0x4206d0),(0x28,0x420c10),(0x1f8,0x4a7f70)]:
    address=struct.unpack('<I',p.get_data(root+slot,4))[0];code=p.get_data(address-0x10000000,6);self.assertEqual(code[:2],bytes.fromhex('ff25'));self.assertEqual(audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],target)
   if root!=0x6a14:
    address=struct.unpack('<I',p.get_data(root+0x1ac,4))[0];code=p.get_data(address-0x10000000,6);self.assertEqual(audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],0x4ad580)
   getter=struct.unpack('<I',p.get_data(root+0x188,4))[0];self.assertEqual(p.get_data(getter-0x10000000,5),bytes.fromhex('66b8d100c3'))

  for host in [0x69e0,0x6d4c,0x666c,0x7090]:
   address=struct.unpack('<I',p.get_data(host+0x1c,4))[0];code=p.get_data(address-0x10000000,6);self.assertEqual(audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],0x519180)

 def test_four_background_roots_inherit_stored_float64_speed(self):
  import pefile
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();audit=NativeBreedStartupValuesTests()
  game=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(game/'Resource'/'Area'/'Family Room.env'))
  exe=pefile.PE(str(game/'Petz 5.exe'))
  imports={x.address:x.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for x in d.imports}
  for root in (0x6a14,0x6d80,0x66a0,0x70c4):
   address=struct.unpack('<I',p.get_data(root+0x27c,4))[0]
   code=p.get_data(address-0x10000000,6)
   self.assertEqual(code[:2],bytes.fromhex('ff25'))
   self.assertEqual(audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],0x420b50)
  # AlpoSprite::GetSpeed: fld qword ptr [ecx+3bd0]; ret. No constant or integer conversion.
  self.assertEqual(exe.get_data(0x420b50-exe.OPTIONAL_HEADER.ImageBase,7),bytes.fromhex('dd81d03b0000c3'))

 def test_remaining_complete_initializer_bodies(self):
  import pefile
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource'/'Area'/'Family Room.env'))
  for rva,size,digest in [(11088, 589, '1a063d6e41372c7de1ff89d1e50df9b6db99d9af3a4471a966b25fb365cb6c66'), (4768, 459, '2f0da6b5bae1564e64a49417c306bfbb811aaeb9a3a019bfdd5670b3d1294918'), (12896, 265, '3d4280561051ed745b0edb34cbf408cc51fac76db280c9c815ef70d879548cf6')]:self.assertEqual(hashlib.sha256(p.get_data(rva,size)).hexdigest(),digest)

 def test_fire_geometry_complete_body_and_dirty_accessors(self):
  import pefile
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();audit=NativeBreedStartupValuesTests();p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource'/'Area'/'Family Room.env'));imports={x.address:x.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for x in d.imports}
  self.assertEqual(hashlib.sha256(p.get_data(0x1d60,216)).hexdigest(),'21d66e845c3999dd55f2ef2b7e9a653457ad16673c6f313052ca8a7250acc2c1')
  self.assertEqual(p.get_data(0x96c0,6),b'KnobA\0')
  for slot,target in [(0x238,0x420aa0),(0x23c,0x420ab0)]:
   address=struct.unpack('<I',p.get_data(0x6a14+slot,4))[0];code=p.get_data(address-0x10000000,6);self.assertEqual(audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],target)
