import os,unittest,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original executable')
class PlaySpriteExecutionEvidence(unittest.TestCase):
 def test_complete_body_descriptor_jump_table_and_live_four_choice_helper(self):
  exe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  read=lambda address,size:exe.get_data(address-0x400000,size)
  self.assertEqual(hashlib.sha256(read(0x546230,0x451)).hexdigest(),'de56c59cfa37244acec61f15c99d2a3b8ac84fb85c81571576d3188bf6a25911')
  self.assertEqual(struct.unpack('<4I',read(0x5be754,16)),(0x510820,0x546230,0x5107c0,0x545ac0))
  self.assertEqual(struct.unpack('<4I',read(0x546684,16)),(0x5463bd,0x5463cb,0x546504,0x5465e8))
  self.assertEqual(hashlib.sha256(read(0x490a60,0x50)).hexdigest(),'5222b0ac3b730a9f780d4860a0f21246f27c6e86560224e42956b72a47212ff3')
  self.assertEqual(struct.unpack('<4I',read(0x490a98,16)),(0x490a90,0x490a81,0x490a86,0x490a8b))
  self.assertEqual(read(0x5462df,5),bytes.fromhex('83f8027ccc'))
  self.assertEqual(read(0x54657c,2),bytes.fromhex('24fb'))
  self.assertEqual(read(0x5465d8,2),bytes.fromhex('24fb'))
