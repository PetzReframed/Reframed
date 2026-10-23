import hashlib,os,unittest
from tests import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class AreaWeatherEvidence(unittest.TestCase):
 def test_complete_controller_bodies_and_snowmaker_identity(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();a=evidence.NativeBreedStartupValuesTests()
  for address,size,digest in [(5183696, 124, 'fbca9a8933cc1e3e0ec2b9ed7e941e2d00abadbcc7551b219f6a2ad5a129940e'), (5183824, 43, '32c73336a96627626a40d71a8c104d77fd0d6b5787513ac3d9b19e53734f5c97'), (5183872, 233, '9807adcf7294af503ab16c77ecd6b99953ea89ec9f381e3ba49beb8cfbb0aba9'), (5184112, 259, '1e1530f29c361c45c295913e0857a5438feda11298c609dc7a8b103e330da36e'), (5184384, 323, 'dd8c23724c38646337ee0f9c6b11066e0ef591f5830bc71166a50bffe8553c94')]:self.assertEqual(hashlib.sha256(a.exe.get_data(address-0x400000,size)).hexdigest(),digest)
  self.assertTrue(any(x.address+0x400000==0x4f11b0 and x.name==b'??0Sprite_SnowMaker@@QAE@_N@Z' for x in a.exe.DIRECTORY_ENTRY_EXPORT.symbols))
