import os,hashlib,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class AdoptionLostPetsEvidence(unittest.TestCase):
 def test_complete_refresh_and_owning_reference_helpers(self):
  module=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Area/Adoption Center.env'))
  for address,size,digest in [(8528, 744, 'a38ffa5c780c0e24cc84cb62c87fcd29f0f89f2c1f16f4f3c96f9af91c0648ef'), (14480, 77, '6401866584342ddeb5944ff86afc0bde2bc9cbc127727ecdbd6944bfd4b08135'), (14656, 42, '9554c192048379b804fe721782a5c17fe708ea6d2d6797a6e37825bb89300f15'), (14736, 55, 'c12e675e11a3c53f5188939762f1554dfbf615dddfc100a96a14364ef868b2d0'), (14800, 201, '4b11904cfa6e6e482721cd1ffaf2db9a13af518b82b49b9c99c49e0df1562166')]:
   self.assertEqual(hashlib.sha256(module.get_data(address,size)).hexdigest(),digest)
  self.assertEqual(module.get_data(0x6120,16),bytes.fromhex('f0380010823d001020390010e0380010'))
