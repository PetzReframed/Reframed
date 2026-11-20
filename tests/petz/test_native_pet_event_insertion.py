import unittest,os,hashlib,struct
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original modules required')
class PetEventEvidence(unittest.TestCase):
 def test_complete_bodies_and_all32_slots(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();audit=NativeBreedStartupValuesTests();e=audit.exe
  for address,size,digest in [(5242256, 271, 'a472b8b841d430cca3da44fbfa79bd503d36daaa4ed72335e02a6180f39efcd6'), (5241984, 266, '4bffa86bd56f0186a4ae29c935df13cead276aba91d953c1a69d6413ec534aac'), (5259328, 141, 'ace962975637e84d0e6b5971054ca1792b5988a57770b67e7bc854ad6de7af7a'), (5259184, 132, 'b22c6fc2f5da9af98b1c4f40abea2601fa1ca75322181f03f6de9f8e140b09db'), (5241648, 227, '68046edebb12572f57f136c46282adbe5ef9bf594ef87408ffcbe060aaac173b'), (5346080, 260, '429cc17285b8256842dee0f76494c93e0723666018e11486cdef6cc7095eaa62'), (5346848, 48, '98abd9bb270a2e7f5ce92a5b5a794b4235f760ce3a4827dbcd3d8efc2b561529'), (4382896, 55, 'c12e675e11a3c53f5188939762f1554dfbf615dddfc100a96a14364ef868b2d0'), (5886048, 24, 'bb9e91316773c410ecb5def3a41996a1eac83e18f4d356790acd9837b651936d')]:self.assertEqual(hashlib.sha256(e.get_data(address-0x400000,size)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<I',e.get_data(0x5be0c4-0x400000,4))[0],0x4cfc70)
  for row,p,_ in audit.modules():
   imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports};address=struct.unpack('<I',p.get_data(row['vtableRva']+0x790,4))[0];code=p.get_data(address-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],0x4ffd90)
