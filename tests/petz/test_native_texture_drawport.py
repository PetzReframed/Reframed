import os,hashlib,struct,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class DrawPortEvidence(unittest.TestCase):
 def test_original_surface_virtuals_and_rtti_identity(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(struct.unpack('<I',p.get_data(1745744,4))[0],4626528)
  self.assertEqual(hashlib.sha256(p.get_data(432224,7)).hexdigest(),'b8daa47a1e2c23c0d84bc9ac1de08473d93f8b72166ba2ff5b06db32826f2236')
  self.assertEqual(struct.unpack('<I',p.get_data(1745748,4))[0],4233456)
  self.assertEqual(hashlib.sha256(p.get_data(39152,1)).hexdigest(),'ae3f4619b0413d70d3004b9131c3752153074e45725be13b9a148978895e359e')
  self.assertEqual(struct.unpack('<I',p.get_data(1745752,4))[0],4626432)
  self.assertEqual(hashlib.sha256(p.get_data(432128,36)).hexdigest(),'356c13a4ee62888bb12d9eb76dc870c56910f8128ed2bdc0c12515c6d9245691')
  self.assertEqual(struct.unpack('<I',p.get_data(1745756,4))[0],4568352)
  self.assertEqual(hashlib.sha256(p.get_data(374048,4)).hexdigest(),'0b78473b3a56c63ff2a64431fb600078066cbe407d3dee7ea8fd7575bd7f82d5')
  self.assertEqual(struct.unpack('<I',p.get_data(1745760,4))[0],4626192)
  self.assertEqual(hashlib.sha256(p.get_data(431888,34)).hexdigest(),'73fc7ce475519caf226c5df3d02713b5ad87c81e13b1ba6db47e26999839f62a')
  self.assertEqual(struct.unpack('<I',p.get_data(0x1aa348,4))[0],0x5c9c68)
  self.assertEqual(struct.unpack('<I',p.get_data(0x1c9c68+12,4))[0],0x63e198)
  self.assertEqual(p.get_data(0x23e198+8,15),b'.?AVXDrawPort@@')
