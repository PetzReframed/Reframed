import hashlib,os,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class OptionStorageEvidence(unittest.TestCase):
 def test_complete_static_initialization_and_registry_read(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();a=evidence.NativeBreedStartupValuesTests()
  for address,size,digest in [(0x477800,223,'028ac38eca24e1daaa7f0499f57f8b72116bf85cf6461c1bc9ce27697a039d5f'),(0x477e40,392,'fa8f0f15baba7904877decedff723526ca7109ad3391e1b8f6916982c03957d1')]:self.assertEqual(hashlib.sha256(a.exe.get_data(address-0x400000,size)).hexdigest(),digest)
  self.assertEqual(a.exe.get_string_at_rva(0x2413dc),b'Software\\StudioMythos\\Petz 5');self.assertEqual(a.exe.get_string_at_rva(0x2414b8),b'%d.%02d.%02d')
  imports={i.address:i.name for d in a.exe.DIRECTORY_ENTRY_IMPORT for i in d.imports};self.assertEqual([imports[x] for x in [0x5a7010,0x5a7014,0x5a7018]],[b'RegOpenKeyExA',b'RegQueryValueExA',b'RegCloseKey'])
if __name__=='__main__':unittest.main()
