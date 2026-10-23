import hashlib,os,unittest
from tests import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class BallzDrawingEvidence(unittest.TestCase):
 def test_complete_coordinator_constructor_and_inline_children(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();audit=evidence.NativeBreedStartupValuesTests()
  for address,size,digest in [(0x459140,1746,'e876a2d559adbfdf9c947190a3f4473a5bd29a7738f13d5b976487c0ce8c345d'),(0x459820,36,'27073c24f6e0b077b853a42a3852271dad4b16bd57bc00a176a3b23d49cfdc55'),(0x45adc0,42,'dede708b41f5aaf272aabb15ea38f4abbabc3a45ed134d266d9a04836fe57437'),(0x45b410,29,'5c20a3c48d79348adf77b9282f57d51c2553a50c3f8157bf68c2fc6dcc9b38e1'),(0x469940,29,'101b65e886830662f30b432d1466cd9ed1ab05aa3a6602730324e7ccbfb04c5c')]:self.assertEqual(hashlib.sha256(audit.exe.get_data(address-0x400000,size)).hexdigest(),digest)
if __name__=='__main__':unittest.main()
