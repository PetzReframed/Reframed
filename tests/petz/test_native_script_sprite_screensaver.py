import unittest,os,hashlib,struct
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original modules required')
class ScreensaverSpriteEvidence(unittest.TestCase):
 def test_full_bodies_and_all32_slots(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();audit=NativeBreedStartupValuesTests();e=audit.exe
  for address,size,digest in [(5194016, 117, '515e46656fcc2e93c09cb021898ac1158ad88c36f647167ce5118944863319f5'), (4949824, 82, '993752ef13757b769a6d7ecc0c0f12296391b67eb37d636f4872a75edf7a7d2c'), (4944272, 293, 'dbe5b70d6ed05f421f924c11591e022ac3e792c963455861e0e892991cfc59ee'), (4949344, 468, 'e87572abcee49c6ca307f589a3cb0d2d2c09d4ef2c058b122b5b677d33a97d94'), (4939520, 24, '660907d46428ef38b61c477ebceedb67fa16479620d09b23925f71f998bc9bda'), (4787136, 41, '5e9b6a82e28637af7d06d22205b9c6c88baf07bd98567ddcaa1fb1e5a7d8b20c')]:self.assertEqual(hashlib.sha256(e.get_data(address-0x400000,size)).hexdigest(),digest)
  for row,p,_ in audit.modules():
   imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
   for slot,target in[(0x3a4,0x4b7190),(0x3fc,0x4b8560),(0x36c,0x4b5f00),(0x400,0x4b8740),(0x678,0x4f4120)]:
    address=struct.unpack('<I',p.get_data(row['vtableRva']+slot,4))[0];code=p.get_data(address-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],target)
