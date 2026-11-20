import os,hashlib,struct,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class AdoptionDrawingEvidence(unittest.TestCase):
 def test_full_sprite_draw_label_translation_and_static_ansi_data(self):
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Petz 5.exe'));m=pefile.PE(str(root/'Resource/Area/Adoption Center.env'))
  self.assertEqual(hashlib.sha256(p.get_data(912288,1388)).hexdigest(),'356e356455f8c5c56b94928d0e3f64843ea7237c3623404b1a7b85a2f8c683f0')
  self.assertEqual(hashlib.sha256(p.get_data(503968,136)).hexdigest(),'afc4f130ccc20b700b9ac846a8bbdbb922d5cef9adc015602d49a9df6530dbd3')
  self.assertEqual(hashlib.sha256(p.get_data(234272,43)).hexdigest(),'a796d959e5b60c9c8803132aef4aea77eee528da9309e88c240c3242b64ce2d2')
  self.assertEqual(hashlib.sha256(p.get_data(175744,32)).hexdigest(),'ef850fe747d4988a9c25ce9696cb42512d3d49e3649534ac3881a170065cbe00')
  self.assertEqual(struct.unpack('<ii',p.get_data(0x24a3e8,8)),(10,0))
  self.assertEqual(m.get_data(0x4460,2),bytes.fromhex('ff25'))
  imports={x.address:x for d in m.DIRECTORY_ENTRY_IMPORT for x in d.imports};exports={x.ordinal:x.address+0x400000 for x in p.DIRECTORY_ENTRY_EXPORT.symbols}
  self.assertEqual(exports[imports[struct.unpack('<I',m.get_data(0x4462,4))[0]].ordinal],0x4deba0)
  self.assertEqual(p.get_data(2401584,6),b'Go To\x00')
  self.assertEqual(p.get_data(2401592,10),b'Adopt Now\x00')
  self.assertEqual(p.get_data(2401604,11),b'Pick A Pet\x00')
  self.assertEqual(p.get_data(2351720,6),b'ButtA\x00')
  self.assertEqual(p.get_data(2351712,6),b'ButtB\x00')
  self.assertEqual(p.get_data(2351704,6),b'ButtC\x00')
  self.assertEqual(p.get_data(2351696,6),b'ButtD\x00')
