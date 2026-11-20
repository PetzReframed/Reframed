import unittest,os,hashlib,struct
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original resources required')
class EnterPetDoorPlanEvidence(unittest.TestCase):
 def test_complete_body_switch_and_children(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();a=NativeBreedStartupValuesTests();e=a.exe
  read=lambda x,n:e.get_data(x-0x400000,n)
  for address,size,digest in [(0x559790,0x4b4,'4079797ad4b6acb89cb7fc748c3785288aaf895027412c0566f05a4014d157ab'),(0x57fe10,0xb9,'6817a8a287fd3093084dd56f95b0f8ab0db5e89198e2da5328b82703096fc59c'),(0x4f4250,0x1a,'3382d5194630fb381fe7bbebb830545a0954443ba934953eac0f0394312fb66b')]:self.assertEqual(hashlib.sha256(read(address,size)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<I',read(0x5bea88+4,4))[0],0x559790)
  self.assertEqual(struct.unpack('<10I',read(0x559c44,40)),(0x5598fd,0x559a11,0x559a84,0x559b2e,0x559b72,0x559b7e,0x559b98,0x559bd3,0x559c2e,0x559beb))
  self.assertEqual(list(read(0x559c6c,21)),[0,1,9,9,2,3,9,9,4,9,9,5,6,9,9,9,7,9,9,9,8])
  self.assertEqual(struct.unpack('<2d',read(0x5a9570,16)),(.5,0.0))
  for row,p,_ in a.modules():
   imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
   for slot,target in [(0x688,0x4f4250),(0x944,0x57fe10)]:
    address=struct.unpack('<I',p.get_data(row['vtableRva']+slot,4))[0];code=p.get_data(address-0x10000000,6)
    self.assertEqual(code[:2],b'\xff\x25',row['name']);self.assertEqual(a.exports[imports[struct.unpack('<I',code[2:])[0]]][1],target,row['name'])
