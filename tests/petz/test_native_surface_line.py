import hashlib,os,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class SurfaceLineEvidence(unittest.TestCase):
 def test_complete_renderer_and_scanline_bodies(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();audit=evidence.NativeBreedStartupValuesTests()
  for address,size,digest in [(0x4684a0,3521,'b4ae9d71c25baf59184de19f211202249a63ed03561de40feb7125c4628ebc56'),(0x468010,51,'aa0e1f686277c20942f3651f3ad82fd39a52fec25f30e5ef8b22eb4a9b821eab'),(0x468090,22,'6e1a9913ed721724135ec223cf889df5a72ef03cf679ede3ea8db7138656f0c3'),(0x4680e0,159,'13c30547edd6d39fd51f21719b95255983f7d1594c91f8691343ca4786e63d23'),(0x4681b0,704,'c8439fd335bc1359c5a14173091e2929aad8d2143a189f9e5442784584c492dd'),(0x468470,43,'060adacdf2cb738db3270e5a93a5e6d0c7abe222c77447ddc93b309d73e625be'),(0x469960,169,'9bb0a9fb54cc7523821a574fcb9420c7bbb982199df7af848d5334c2e24e122c'),(0x434070,140,'ff2b3e12d337517c00a7f10e8a3c13d899cc3b0f4b9c444ce251738be8f51a61')]:self.assertEqual(hashlib.sha256(audit.exe.get_data(address-0x400000,size)).hexdigest(),digest)
if __name__=='__main__':unittest.main()
