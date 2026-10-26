import os,unittest,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original executable')
class PaintEvidence(unittest.TestCase):
 def test_all_seven_complete_bodies(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for address,size,digest in [(4753488, 325, '954ac383907350959c572960cd67c77a2759ad3f052a4c2b3fa60efc89963f09'), (4754992, 280, 'cfeebd4b8efb3f4baabc3ea72fbca8edd6f78c464897f805aeb6e6c6d6835a51'), (4753824, 94, '41f76bbe09b8917207920bb85a51e94ab7c183854dc6472ca1792bdb403f7961'), (4753920, 94, 'cb4dbee6ee6f70914156378289a2d0acf7eb2fc54d8a9f6cd419d135bc446d0a'), (4376624, 361, 'ef1f981888cc7f180b9b39565af21868af22f9b63a2e48db3938abdc5339f103'), (4377232, 124, 'ac0dcd743a178bbf8112665eaa4bd23a5119a01f913a55866ad22f40fa14b1f4'), (4382496, 179, '3159a274f3169cfff6b007642c9ad45e2c71a91e76145589ae6cbf8566ae62b4')]:
   self.assertEqual(hashlib.sha256(p.get_data(address-0x400000,size)).hexdigest(),digest)
 def test_actual_virtual_bindings(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for slot,address in [(0x60,0x488e30),(0x74,0x488850),(0x78,0x4889a0),(0x7c,0x488a00)]:self.assertEqual(struct.unpack('<I',p.get_data(0x1aa99c+slot,4))[0],address)
