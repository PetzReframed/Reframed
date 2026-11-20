import hashlib,os,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class DisplaySurfaceEvidence(unittest.TestCase):
 def test_complete_display_wrapper_acquisition_and_startup_sequence(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  for va,n,h in [(0x4643a0,36,'615ef3c4cb0a82ba1ce1604febc2d63fd6f57d00fac655ad9b5bff326739698e'),(0x43df30,751,'e90f0cb14dc39811ec889586235a82b12a66bdcd15bb534c6f84dfc031fef7e6'),(0x4f1e90,248,'30e094300e106f2df5a83b600435aa4011abcfc99f838285a29ee939b6292d3a')]:
   self.assertEqual(hashlib.sha256(exe.get_data(va-0x400000,n)).hexdigest(),h)
