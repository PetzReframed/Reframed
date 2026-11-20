import hashlib,os,struct,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class YarnDrawingEvidence(unittest.TestCase):
 def test_complete_original_paint_and_imported_surface_filmstrip_contracts(self):
  root=Path(os.environ['PETZ_GAME_DIR']);toy=pefile.PE(str(root/'Resource/Toyz/Yarn Ball.toy'));exe=pefile.PE(str(root/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(toy.get_data(0x1790,1316)).hexdigest(),'eef1f88e9f646515f0b4b841fb9962913dfbbfbf392a24b416e7808ae3f74c7e')
  imports={item.address:item.ordinal for module in toy.DIRECTORY_ENTRY_IMPORT for item in module.imports};self.assertEqual(imports[0x10003374],10001);self.assertEqual(imports[0x10003378],4892)
  exports={item.ordinal:item.address+0x400000 for item in exe.DIRECTORY_ENTRY_EXPORT.symbols};self.assertEqual(exports[10001],0x435540);self.assertEqual(exports[4892],0x4696d0)
  self.assertIn(b'.?AVArea@@\0',toy.get_data(0x41b8,24));self.assertIn(b'.?AVHost@@\0',toy.get_data(0x4088,24))
  self.assertEqual(struct.unpack('<I',toy.get_data(0x34a0+0x74,4))[0],0x10001790)
  self.assertEqual(struct.unpack('<I',toy.get_data(0x34a0+0x50,4))[0],0x1000250e);self.assertEqual(toy.get_data(0x250e,6),bytes.fromhex('ff25f4320010'));self.assertEqual(imports[0x100032f4],6082);self.assertEqual(exports[6082],0x47e770)
  for address,size,digest in [(0x4696d0,18,'5e7d899e9764b5caf40d45e7e17c5a5ade1b1f3fbb35298a03fa5e58927f3ecf'),(0x469710,18,'29782501d0ae3bf786e12d94044486d09ea92b6b63c13a8d3c82786970cee27c'),(0x469800,36,'356c13a4ee62888bb12d9eb76dc870c56910f8128ed2bdc0c12515c6d9245691'),(0x45b520,4,'0b78473b3a56c63ff2a64431fb600078066cbe407d3dee7ea8fd7575bd7f82d5'),(0x469860,7,'b8daa47a1e2c23c0d84bc9ac1de08473d93f8b72166ba2ff5b06db32826f2236')]:self.assertEqual(hashlib.sha256(exe.get_data(address-0x400000,size)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<6I',exe.get_data(0x1aa34c,24)),(0x464250,0x469860,0x4098f0,0x469800,0x45b520,0x469710))
