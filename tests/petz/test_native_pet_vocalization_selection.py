import unittest,os,hashlib,struct
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original modules required')
class VocalizationEvidence(unittest.TestCase):
 def test_complete_bodies_and_all32_slots(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();audit=NativeBreedStartupValuesTests();e=audit.exe
  for address,size,digest in [(5693008, 984, 'b3c9a65837bb1b8702a36bdb5365564ff3fd36e0b76763d435ac1674861ff2a5'), (4786688, 38, 'ddcb005b8e33534416629e51f528fb6a37b3e9fe99ec04c32727a2511698d80a'), (4786736, 43, '777084bdcff0c4f7fcca95c3120847885d8756f434f9ebf1db5b00e06074c7d9'), (5765616, 42, 'c2db54d7d9b682637ec5bdf1a1f45b323c219009241fca71694f5e797bedaa30'), (4945104, 57, '6e24fcd7ff367aea05437b994f7a4cfdc8e39e4f3322ea838ca9ed2ad4934464'), (4945296, 57, '28146a6a899aece358321823db9c73e9b43f054ea89529eaed538ee171fd6bb2'), (4945424, 57, 'bde835c550b66522757691a288e80bd0890d87e9ec48735d12c146e375179060'), (5452144, 16, '09b2acfb55974cb63a7e470b0ab32349b10eb80ea7c29e53dd4467c2f3aea7c9')]:self.assertEqual(hashlib.sha256(e.get_data(address-0x400000,size)).hexdigest(),digest)
  for row,p,_ in audit.modules():
   imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
   for slot,target in [(0x81c,0x56de50),(0x924,0x57f9f0),(0x3c8,0x4b7590),(0x3d0,0x4b7610)]:
    address=struct.unpack('<I',p.get_data(row['vtableRva']+slot,4))[0];code=p.get_data(address-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],target)
