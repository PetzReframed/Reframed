import os,unittest,hashlib,struct
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original resources required')
class InBasketPlanEvidence(unittest.TestCase):
 def test_complete_plan_children_switch_and_all32_imports(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();a=NativeBreedStartupValuesTests();e=a.exe;read=lambda address,size:e.get_data(address-0x400000,size)
  for start,end,digest in [(0x55cdb0,0x55d076,'08572ab22a0b57c4ea88d9800c5a3d8ec3daf65dd8dd7a93ce4cbba98ffca661'),(0x4b5e40,0x4b5e77,'1175db2286f2884937ee9ae8da3de640d4e2975e337e0fd8516597021ebe7f77'),(0x4f42b0,0x4f436f,'08a5fb640c16a3164b8a42c345fa6d5d147cc45c908d0f6e135ebb1f90e7de3f')]:
   self.assertEqual(hashlib.sha256(read(start,end-start)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<I',read(0x5becc8+4,4))[0],0x55cdb0)
  self.assertEqual(struct.unpack('<6I',read(0x55d078,24)),(0x55ce58,0x55cee4,0x55cf1e,0x55cfcc,0x55cff1,0x55ce69))
  self.assertEqual(list(read(0x55d090,13)),[0,5,1,5,2,5,5,5,3,5,5,5,4])
  for row,p,_ in a.modules():
   imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
   for slot,target in [(0x360,0x4b5e40),(0x694,0x4f42b0),(0x1bc,0x4a7bb0)]:
    address=struct.unpack('<I',p.get_data(row['vtableRva']+slot,4))[0];code=p.get_data(address-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25',row['name']);self.assertEqual(a.exports[imports[struct.unpack('<I',code[2:])[0]]][1],target,row['name'])
