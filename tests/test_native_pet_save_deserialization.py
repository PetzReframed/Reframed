import hashlib,os,unittest
from tests import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class SavedDeserializationEvidence(unittest.TestCase):
 def test_complete_outer_loader_and_elapsed_history_bodies(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(exe.get_data(0xd8150,0x82f)).hexdigest(),'3e05538c8b99960685c941b2ecd32b58a406342f35a2c8f3c8a1e3755ca17128')
  self.assertEqual(hashlib.sha256(exe.get_data(0xee8e0,0x43)).hexdigest(),'f2d94916e1bc63f76ad576102022fa6f93cb6e3c9d90aea71532d45b7fa0cf19')
  import struct
  self.assertEqual(struct.unpack('<d',exe.get_data(0x1b9db0,8))[0],1/86400)
 def test_enclosing_file_loader_and_original_open_protection(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(exe.get_data(0xd8eb0,0x2d8)).hexdigest(),'02ec5f16bd3ffc0fd4773704154e64daef95aee30adcb9a259b278b37b19cbcf')
  import pefile,struct
  crt=pefile.PE(r'C:\Windows\SysWOW64\msvcirt.dll')
  symbol=next(x for x in crt.DIRECTORY_ENTRY_EXPORT.symbols if x.name==b'?openprot@filebuf@@2HB')
  self.assertEqual(struct.unpack('<i',crt.get_data(symbol.address,4))[0],420)
