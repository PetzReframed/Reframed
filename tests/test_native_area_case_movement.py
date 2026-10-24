import hashlib,os,struct,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeAreaCaseMovementTests(unittest.TestCase):
 def test_full_movement_recenter_door_reset_and_unwind(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab');p=pefile.PE(data=raw);read=lambda a,n:p.get_data(a-0x400000,n)
  for a,n,h in [(0x4cdf40,291,'fbe01cd0fa8870e0bda90febc00939c7b11678a53537dad30e5665c2905e9966'),(0x4e32b0,305,'80158f3ba051918c00aad5ebeaaca0dfc150f0887b31bcedb954187b6280085c'),(0x4e7c60,121,'e69584320b9b9e31fe48b43a88ddd733284d173a70cacf142f7e8fe7cfb1b0e9'),(0x59a640,34,'a18c9fc520dd3552cf328e395d4d03266a215885d29c9d8ab9064750c180b3a8'),(0x48ad00,30,'091ed9c8065fd0edceed3f65b440a4b468dfbc90429259642f4c276ffe9f07f2')]:self.assertEqual(hashlib.sha256(read(a,n)).hexdigest(),h)
  self.assertEqual(read(0x4cdfad,2),bytes.fromhex('6a02')) #recursive snapshot
  self.assertEqual(read(0x4cdf83,3),bytes.fromhex('8b4f10')) #reload scene after removal
  self.assertEqual([p.get_string_at_rva(v-0x400000) for v in struct.unpack('<3I',read(0x64a88c,12))],[b'SizeAA',b'SizeBA',b'SizeCA'])
  self.assertEqual(p.get_string_at_rva(0x64a6ac-0x400000),b'DoorA')
  self.assertEqual(struct.unpack('<I',read(0x5bad18+0x1f8,4))[0],0x4a7f70)
  self.assertEqual(struct.unpack('<6I',read(0x5de7c8,24)),(0xffffffff,0x59a640,0,0x59a648,0xffffffff,0x59a650))
