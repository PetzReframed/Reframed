import hashlib,os,struct,unittest
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class PersonalityPairWritingEvidence(unittest.TestCase):
 def test_complete_setter_reserve_constructor_growth_and_unwind(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();p=NativeBreedStartupValuesTests.exe
  read=lambda a,n:p.get_data(a-0x400000,n)
  for address,size,digest in [(0x5308a0,0x21,'6eded0c1a3ff60c9c873b591f0a2c8fd4f4c2a12405b0ac8b436ef38fbc51390'),(0x5314c0,0x148,'3081eb5cc4f5f642304e64732f4eefdb4a3c4cd50e6939af8908a9f96b39167f'),(0x535210,0xd6,'7521780850ff7424187e5914f76f0b5c5316a33b840f769a059f1e3c4c372737'),(0x535050,0x6b,'350f2a5095d7e149a72775f230efab6032f10809a8b5c4becad8177b2992db78'),(0x42e0b0,0x37,'c12e675e11a3c53f5188939762f1554dfbf615dddfc100a96a14364ef868b2d0'),(0x5a17b0,0x12,'b28af18ad4f3bda4457f5ae589ab30bf3a571cc4e3dec54809a5cbf567e6fb19')]:self.assertEqual(hashlib.sha256(read(address,size)).hexdigest(),digest,hex(address))
  self.assertEqual(struct.unpack('<10I',read(0x5e62b0,40)),(0x19930520,1,0x5e62d0,0,0,0,0,0,0xffffffff,0x5a17b0))
  self.assertEqual(read(0x4098f0,1),b'\xc3')
  imports={s.address:(d.dll,s.name) for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
  self.assertEqual(imports[0x5a743c],(b'RPCRT4.dll',b'UuidEqual'))

 def test_complete_temporary_pair_overrides(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();p=NativeBreedStartupValuesTests.exe
  for address,size,digest in [(0x5308d0,109,'766fad437b7a868536178320774f1e323c076306a8565a5524b50ed2e1a926a8'),(0x530940,92,'8095813320a29ef229607722ac5c8f5a6d089c2e7da5ec699c31aeb8062b9cf8')]:
   self.assertEqual(hashlib.sha256(p.get_data(address-0x400000,size)).hexdigest(),digest)
