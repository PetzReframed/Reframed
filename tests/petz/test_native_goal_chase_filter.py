import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeGoalChaseFilterTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_chase_filter(self):
  self.assertEqual(hashlib.sha256(self.read(0x539f10,1292)).hexdigest(),'f630f1f440e0f8409c2b2bb4c895b1d13f6e8eebbcc5d2391eb3d3ef1095058e')
  self.assertEqual(struct.unpack('<I',self.read(0x5be330+12,4))[0],0x539f10)
  self.assertEqual(struct.unpack('<d',self.read(0x5aa3a8,8))[0],10)

 def test_family_toy_physical_holder_query_is_exact_false_body(self):
  exports={s.ordinal:0x400000+s.address for s in self.pe.DIRECTORY_ENTRY_EXPORT.symbols}
  self.assertEqual(self.read(0x4b2670,3),bytes.fromhex('32c0c3'))
  for name,table in [('Wool Scratching Post',0x249c),('Blue Dog Brush',0x249c),('Cuckoo Clock',0x24a0),('White Pillow',0x24fc),('Blue Pillow',0x24fc)]:
   with self.subTest(name=name):
    toy=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource'/'Toyz'/f'{name}.toy'))
    imports={s.address:s.ordinal for d in toy.DIRECTORY_ENTRY_IMPORT for s in d.imports}
    pointer=struct.unpack('<I',toy.get_data(table+0x240,4))[0]
    code=toy.get_data(pointer-toy.OPTIONAL_HEADER.ImageBase,6)
    self.assertEqual(code[:2],bytes.fromhex('ff25'))
    self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]]],0x4b2670)

 def test_all32_breed_and_base240_bindings(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();audit=NativeBreedStartupValuesTests()
  self.assertEqual(self.read(0x4b2670,3),bytes.fromhex('32c0c3'))
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',self.read(table+0x240,4))[0],0x4b2670)
  count=0
  for row,pe,_ in audit.modules():
   imports={s.address:s.ordinal for d in pe.DIRECTORY_ENTRY_IMPORT for s in d.imports}
   target=struct.unpack('<I',pe.get_data(row['vtableRva']+0x240,4))[0]
   code=pe.get_data(target-pe.OPTIONAL_HEADER.ImageBase,6)
   self.assertEqual(code[:2],bytes.fromhex('ff25'))
   self.assertEqual(audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],0x4b2670,row['name']);count+=1
  self.assertEqual(count,32)
