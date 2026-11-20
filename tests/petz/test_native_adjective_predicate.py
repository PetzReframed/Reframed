import os,unittest,struct
from pathlib import Path
from hashlib import sha256
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class AdjectivePredicateEvidence(unittest.TestCase):
 def test_complete_constructor_test_compare_and_destructor(self):
  e=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for a,n,h in [(4941072, 24, 'b877caa9b0d683a49f019a376f8196eb3ecdde1a473e1fe2693fab233defa891'), (5022064, 145, '293a11ad115bfc21dc3561ab330cd7c7a80c626bd0c028dd953403a65a903ce1'), (5022896, 300, 'e993240df265d041ac18fb7aa47acdf910c8a91a929b14ff28bebdc561b84e7d'), (4841776, 189, '3cbb394b98e60d8e0155092af40b5f84088272e8eca58c300504cedc1e429877'), (4568336, 4, '01d3abacb68aac3537badfe563d0e21d0244fb61db1d805bcef8f455407fad96')]:self.assertEqual(sha256(e.get_data(a-0x400000,n)).hexdigest(),h)
  self.assertEqual(struct.unpack('<7I',e.get_data(0x1b1554,28)),(0x4032e0,0x403300,0x49e110,0x4ca170,0x49dfc0,0x4ca4b0,0x45b510))
