import hashlib,os,struct,unittest
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class PetSocialPairEvidence(unittest.TestCase):
 def test_complete_body_pair_constructor_rng_and_all_breed_slots(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests as T
  T.setUpClass();a=T();e=a.exe;read=lambda address,size:e.get_data(address-0x400000,size)
  for start,end,digest in [(0x575400,0x5755b3,'60088f4e14eb173858ef4c561997eda6818c0cdc8c4f38db83958b33fe9164f6'),(0x533170,0x533180,'09b2acfb55974cb63a7e470b0ab32349b10eb80ea7c29e53dd4467c2f3aea7c9'),(0x490bc0,0x490be9,'5e9b6a82e28637af7d06d22205b9c6c88baf07bd98567ddcaa1fb1e5a7d8b20c')]:
   self.assertEqual(hashlib.sha256(read(start,end-start)).hexdigest(),digest)
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',read(table+0x764,4))[0],0x575400)
  for row,module,_ in a.modules():
   imports={s.address:s.ordinal for d in module.DIRECTORY_ENTRY_IMPORT for s in d.imports}
   pointer=struct.unpack('<I',module.get_data(row['vtableRva']+0x764,4))[0]
   code=module.get_data(pointer-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25',row['name'])
   self.assertEqual(a.exports[imports[struct.unpack('<I',code[2:])[0]]][1],0x575400,row['name'])
