import os,hashlib,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class AdoptionPostRebuildEvidence(unittest.TestCase):
 def test_complete_rebuild_deleting_destructor_and_bitmap_getter(self):
  root=Path(os.environ['PETZ_GAME_DIR']);module=pefile.PE(str(root/'Resource/Area/Adoption Center.env'));exe=pefile.PE(str(root/'Petz 5.exe'))
  for address,size,digest in [(0x1870,474,'61992dcb404483ea84f63605cd1af34d12fa0bf3b92a3a15e418f9c2985d8962'),(0x1a50,30,'f5b093e4fb46ec6e70ca67273d60f7e2bf3d14eac94584c1b0e9fd2692885e17')]:
   self.assertEqual(hashlib.sha256(module.get_data(address,size)).hexdigest(),digest)
  self.assertEqual(exe.get_data(0x6d940,3),bytes.fromhex('8b01c3'))
  self.assertEqual(module.get_data(0x3870,31),bytes.fromhex('568b7424088b0685c0741050ff155453001083c404c706000000005ec20800'))
