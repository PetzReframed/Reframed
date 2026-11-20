import os,unittest
from hashlib import sha256
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original executable')
class NativeSaveFileListEvidence(unittest.TestCase):
 def test_complete_original_file_list_bodies(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  for start,size,digest in [(0x478420,0x24,'2cdcbbdcd3604447c53138d6e4ca07e6ae9fffeed03b7237e75a473fd9fcc95f'),(0x478450,0x22,'c05d4d350a11ec9364cea52b6c3981846201316609d6e1b48283e340f4208963'),(0x4784a0,0xea,'224825cddf6ad5348797325536d93697051ec71658849283b2103fe89e4d8a81'),(0x4785a0,0x70,'1a97de643fe814e43078a841713ea6f0b8bbd8d5c053ac286c7a188d8c7d694a'),(0x478690,0x34c,'8a54f90e7db7f61ac7918f98c872d9504c7d4d7b002dd177c825b8e4b08bbad8')]:self.assertEqual(sha256(exe.get_data(start-0x400000,size)).hexdigest(),digest)
