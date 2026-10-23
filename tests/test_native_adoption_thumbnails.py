import os,unittest
from pathlib import Path
from hashlib import sha256
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original executable')
class ThumbnailEvidence(unittest.TestCase):
 def test_complete_original_bodies(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for address,size,digest in [(4585680, 1037, '0870c61685ccda3b2ed51218cac9636992d84f1f97f774b1f9576d47660ae473'), (4586720, 719, '7bf6272c4f28a96ba78864ca8ebe1f47ae03b99d0d230159672ab1bedb28dbed'), (4587792, 195, '8cf27b8db42c3913b67e2cc5fa551147ab8f50f0e508124f80f95396e0d3eb33'), (4588000, 174, 'ba3b71edd3586c29a296584f648d589405ef04aa0bc12aeb3c4017a03a871f16'), (5104816, 656, '3d066d3ef3e7ef24f2f08b806933622a6104fa77945433871b49d442e397d7c0'), (4789568, 67, '15bb0062c14ed13c97f96cb9c73dc14f1452959e31351c181923ad0391948621')]:self.assertEqual(sha256(p.get_data(address-0x400000,size)).hexdigest(),digest)
