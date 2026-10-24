import hashlib,os,struct,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeCaseStartupTests(unittest.TestCase):
 def test_original_owner_constructor_publication_and_oberon_slice(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab');p=pefile.PE(data=raw);read=lambda a,n:p.get_data(a-0x400000,n)
  for a,n,h in [(0x4e0920,22,'1aa620330f060f679c7fd9afc980c91a67c3d0af26eeb717307f3f525692610b'),(0x4e0940,10,'5768db38b79f84c53852b9e94d2edd6f154de6900a58e02d6a40efb2113f1b47'),(0x4e09c0,103,'1ddd1bcf8ce47c2f06fa5660b435f3b06f9a8c60106e16d1f7d48059ccb677b7'),(0x4e50f0,22,'7f5219c2fd763b1e02ec4c4d4f1267faea5dfe2e33b83d7d86d99bae68cb674b'),(0x4ccb8c,117,'8a5c2d98078b529fa9bc3e21a66210f79fd69767255004b7a9c2f0b37f33b05d'),(0x4e3f80,79,'7f9ad3894a55ea1f7f530284264ead413130daea70bd8f1d2b6141d75df3cf53')]:self.assertEqual(hashlib.sha256(read(a,n)).hexdigest(),h)
  self.assertEqual(struct.unpack('<4I',read(0x5b1524,16)),(0x406470,0x403300,0x4929b0,0x4098f0))
  self.assertEqual(read(0x4ccbc6,3),bytes.fromhex('8b700c')) # receiver captured before mapping ID
  self.assertEqual(read(0x4ccbf0,7),bytes.fromhex('c745c4ac765a00')) # normal inline base retirement
  self.assertEqual(struct.unpack('<I',read(0x5ba594+0x28,4))[0],0x4e3f80)

  for offset,target in [(0x1c4,0x4206f0),(0x1c8,0x420700),(0x18c,0x4206c0),(0x190,0x4206d0)]:self.assertEqual(struct.unpack('<I',read(0x5bad18+offset,4))[0],target)
  self.assertEqual(struct.unpack('<I',read(0x5ba5c8+0x68,4))[0],0x420c90)
