import hashlib,os,struct,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeActorRemovalTests(unittest.TestCase):
 def test_full_bodies_and_toy_imports(self):
  root=Path(os.environ['PETZ_GAME_DIR']);raw=(root/'Petz 5.exe').read_bytes();self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab');pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  for a,n,digest in [(0x4d3cd0,132,'8e045e580e27c978241deaffb37a73d9e411392d0b25ef4d1f2331a278da0753'),(0x4a85e0,64,'1051a1356b8c00420416987065dfd0797fcd47188050f885f9f4debc8a643c8f'),(0x4cfdd0,7,'613a7ea1aba83977ef0da9e4a76cf3eaa7b280440dbefae74ab8dedc5084d653')]:self.assertEqual(hashlib.sha256(read(a,n)).hexdigest(),digest)
  self.assertEqual(read(0x646f44,5),b'Crib\0')
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:
   for slot,target in [(0x6c,0x4d3cd0),(0x470,0x4cfdd0)]:self.assertEqual(struct.unpack('<I',read(table+slot,4))[0],target)
  for name,rva in [('Milk Bottle.toy',0x24dc),('Bone.toy',0x24cc),('Rubber Star Ball.toy',0x249c),('Yarn Ball.toy',0x34a0)]:
   module=pefile.PE(str(root/'Resource'/'Toyz'/name));a=struct.unpack('<I',module.get_data(rva+0x6c,4))[0];thunk=module.get_data(a-module.OPTIONAL_HEADER.ImageBase,6);self.assertEqual(thunk[:2],b'\xff\x25');imports={i.address:i.ordinal for lib in module.DIRECTORY_ENTRY_IMPORT for i in lib.imports};ordinal=imports[struct.unpack('<I',thunk[2:])[0]];self.assertEqual(ordinal,6251);self.assertEqual(next(e.address+0x400000 for e in pe.DIRECTORY_ENTRY_EXPORT.symbols if e.ordinal==ordinal),0x4a85e0)
 def test_all32_pet_removal_slots(self):
  from tests.petz import test_native_breed_startup_values as evidence
  evidence.NativeBreedStartupValuesTests.setUpClass();audit=evidence.NativeBreedStartupValuesTests();count=0
  for row,pe,_ in audit.modules():
   imports={x.address:x.ordinal for lib in pe.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
   for slot,target in [(0x6c,0x4d3cd0),(0x470,0x4cfdd0)]:
    a=struct.unpack('<I',pe.get_data(row['vtableRva']+slot,4))[0];thunk=pe.get_data(a-0x10000000,6);self.assertEqual(thunk[:2],b'\xff\x25');self.assertEqual(audit.exports[imports[struct.unpack('<I',thunk[2:])[0]]][1],target,row['name'])
   count+=1
  self.assertEqual(count,32)
