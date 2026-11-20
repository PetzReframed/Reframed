import hashlib,os,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class NativeSoundCacheStorageEvidence(unittest.TestCase):
 def test_complete_cache_body_and_shared_pool_offsets(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  read=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x42f520,548)).hexdigest(),'54a242d1b2613806f47cf7105411d4fded069e93449732d0736a17e93099e847')
  for a,b in [(0x42f584,'bfccb46500'),(0x42f5b9,'8db7d4feffff'),(0x42f5f8,'81c75c010000'),(0x42f666,'8b86c0b46500'),(0x42f698,'c686f0b4650000'),(0x42f707,'8db6d8b46500'),(0x42f561,'6870206600'),(0x42f717,'6870206600')]:self.assertEqual(read(a,len(bytes.fromhex(b))),bytes.fromhex(b))
  self.assertEqual(read(0x405ce0,1),b'\xc3')
  self.assertEqual(read(0x48c940,5),bytes.fromhex('32c0c20800'))
