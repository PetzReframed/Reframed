import hashlib, os, struct, unittest
from tests.petz import test_native_breed_startup_values as evidence

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR')
class SoundPoolLifetimeEvidence(unittest.TestCase):
 def test_complete_initializer_rows_and_guarded_reverse_destruction(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  for start,end,digest in [
   (0x432df0,0x432e17,'32b9a160b04b84b8761ec69421816bf04765393ef7879336797d4cac774fa2df'),
   (0x432e20,0x432e4b,'d3ac0c9c2c99f2ae0a05a062c6a139aff3a642b8d2318f4df43d1d0d0aba0627'),
   (0x432b20,0x432b93,'3912fd53165d0ab992be13d1e2e91e40641c8962acc13c7e8aac192a6b81a9d0'),
   (0x432ba0,0x432ba5,'9e74de66bfca47417119a06f5c65a5b71bcb3a285ea4c2c1e0a7fcf560b82d6a'),
   (0x43b8d0,0x43b90b,'118c6293cf1c2ebe5f45e0afdcc9a900434fb6600324035ce75881fefcad8442'),
   (0x43c0e0,0x43c134,'f8a954e8831da3bedf163fd10d8dbd35f92203524c88e21a16c5b4e58fe93511'),
   (0x594312,0x594394,'4c74a9c16d801b35f0fae5d9c8cbb3fd1eafcffd5a3327973c58886ddf1443b8'),
   (0x594394,0x594414,'ad4389b51c3251df4af8bfbc99c1ab81afb2cef4f8167c1ce0a10c00232869c8'),
   (0x594414,0x594488,'21cb4a24b7330551728cbd9719380640da84debb1bc770c108c6d430ca242d8f')]:
   self.assertEqual(hashlib.sha256(exe.get_data(start-0x400000,end-start)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<I',exe.get_data(0x638e80-0x400000,4))[0],0x432df0)
  for address in [0x66205c,0x6620b4]:
   section=exe.get_section_by_rva(address-0x400000)
   self.assertGreaterEqual(address-0x400000,section.VirtualAddress+section.SizeOfRawData)
   self.assertLess(address-0x400000,section.VirtualAddress+section.Misc_VirtualSize)
