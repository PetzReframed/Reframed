import unittest,os,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class PreferredTargetEvidence(unittest.TestCase):
 def test_complete_body_and_neutral_constant(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x12fe20,680)).hexdigest(),'87d5b05561cb5b218049c42500b537cc831b38860c3f2fd189b5003167e12898')
  self.assertEqual(struct.unpack('<i',p.get_data(0x1b684c,4))[0],50)
 def test_mouse_sprite_casts_to_alpo_sprite(self):
  # 52fe20's __RTDynamicCast(..., AlpoSprite 63bfb0): MouseSprite's RTTI base classes include it at offset 0.
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));base=p.OPTIONAL_HEADER.ImageBase
  u=lambda va:struct.unpack('<I',p.get_data(va-base,4))[0]
  col=u(0x5b7124-4);self.assertEqual(u(col+4),0);chd=u(col+16);array=u(chd+12)
  bases=[u(u(array+4*i)) for i in range(u(chd+8))]
  self.assertEqual(bases[0],0x6494f0);self.assertIn(0x63bfb0,bases)
  alpo=u(array+4*bases.index(0x63bfb0));self.assertEqual(struct.unpack('<i',p.get_data(alpo+8-base,4))[0],0)
