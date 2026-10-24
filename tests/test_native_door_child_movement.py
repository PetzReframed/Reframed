import hashlib,os,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Original source requires PETZ_GAME_DIR')
class NativeDoorChildMovementTests(unittest.TestCase):
 def test_complete_occupied_child_block(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab');p=pefile.PE(data=raw);read=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x4e7b4c,230)).hexdigest(),'9954224dfa00398a7dff380950ed393aa9b59690404b9ff7823d9bfce10c54f8')
  self.assertEqual(read(0x4e7b97,3),bytes.fromhex('ff5234'));self.assertEqual(read(0x4e7be6,3),bytes.fromhex('ff5238'));self.assertEqual(read(0x4e7bf2,3),bytes.fromhex('ff5210'))
  self.assertEqual(read(0x4e7bf9,9),bytes.fromhex('8b4424348b0e8b04b8'))
