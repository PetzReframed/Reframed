import os,hashlib,struct,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class AdoptionBackgroundUpdateEvidence(unittest.TestCase):
 def test_complete_original_host_methods_and_module_counter(self):
  module=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Area/Adoption Center.env'))
  for address,size,digest in [(5008, 661, 'c0ed4e74765448b99e62d72d91a082a1fa1b763d2e24975b17ef3d5063f645ec'), (5680, 89, '8c4561be649cd40290110ca30391bab2cd69798c849f5a072e98a1ed183f92b3'), (7984, 339, '6692d3dd6875edb4e99fa3c4835f4b686259b52e761614e99ebe2ef2dd4408d2'), (8336, 78, '1f0db69e8c1ce50e971f2803a7351c2db93bf7416e718c3006a15497e3045956')]:
   self.assertEqual(hashlib.sha256(module.get_data(address,size)).hexdigest(),digest)
  for table,first,last in [(0x5604,0x10001390,0x10001630),(0x5974,0x10001f30,0x10002090)]:
   self.assertEqual(struct.unpack('<III',module.get_data(table,12)),(first,0x10003dd0,last))
  self.assertEqual(module.get_data(0x87d0,4),bytes(4))
