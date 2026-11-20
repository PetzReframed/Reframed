import os,unittest,struct
from pathlib import Path
from hashlib import sha256
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original EXE required')
class FilmstripCacheDestructionEvidence(unittest.TestCase):
 def test_full_process_cache_destructor_initializer_exit_and_unwind(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:p.get_data(a-0x400000,n)
  for a,n,h in [(0x4344b0,274,'fc40a30b4dbe0572422a3b2fe88ce7d1d4407c197d7bf26bb1305447706782dd'),(0x4345d0,22,'8dbe2467517bc7d62f813ce9930f1d34a3a443a0a2ad1d5cd32d75a3215cf1ad'),(0x4345f0,10,'a26476c698bf33a4898b05ca349030c25cfc1d987152892b8689843c5710954d'),(0x595740,33,'6e0defe359c58527ec6183ffe3196cc86996a32a0b4a47cf88a1bc5cdd85df68')]:self.assertEqual(sha256(read(a,n)).hexdigest(),h)
  self.assertEqual(struct.unpack('<III',read(0x5d8fa8,12)),(0x19930520,2,0x5d8fc8))
  self.assertEqual(struct.unpack('<iIiI',read(0x5d8fc8,16)),(-1,0x595740,0,0x595748))
  self.assertEqual(read(0x519180,3),bytes.fromhex('c20800'))
