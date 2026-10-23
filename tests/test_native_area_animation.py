import hashlib,os,struct,unittest
from tests import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class AreaAnimationEvidence(unittest.TestCase):
 def test_complete_constructor_update_jump_table_and_platform_import(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();a=evidence.NativeBreedStartupValuesTests()
  for address,size,digest in [(0x4ace60,235,'55337d489ef71fa33c2e73bb3bb237dec6209b0b17832731f6d067daad43e903'),(0x4acf50,379,'1d05ca95ed376b02fa9f44948f8069f544d9c890fd12a706b0617ddb42717de5')]:self.assertEqual(hashlib.sha256(a.exe.get_data(address-0x400000,size)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<5I',a.exe.get_data(0xad0cc,20)),(0x4acffe,0x4ad06a,0x4ad0c4,0x4ad035,0x4ad060))
  self.assertEqual(a.exe.get_string_at_rva(0x23b65c),b'Day-Night Mode')
  imports={i.address:i.name for d in a.exe.DIRECTORY_ENTRY_IMPORT for i in d.imports};self.assertEqual(imports[0x5a7194],b'GetLocalTime')
if __name__=='__main__':unittest.main()
