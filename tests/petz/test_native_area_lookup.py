import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class AreaLookupEvidence(unittest.TestCase):
 def test_complete_lookup_translation_and_exit_call_abi(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  for address,size,digest in [(0x4ced30,197,'a88ecb720d226b352179406f5ace3a3a479bd409fe960585c1c3b18afe839f5d'),(0x47b130,136,'a726328846ab46f728419d79a34e66f680d9343642a025c30b70d1410fcc0258')]:
   self.assertEqual(hashlib.sha256(exe.get_data(address-0x400000,size)).hexdigest(),digest)
  self.assertEqual(exe.get_data(0x246f44,5),b'Crib\0')
  self.assertEqual(exe.get_data(0x4cedf2-0x400000,3),b'\xc2\x04\x00')
  self.assertEqual(exe.get_data(0x4af598-0x400000,7),b'\x6a\xff\x68'+struct.pack('<I',0x646f44))
