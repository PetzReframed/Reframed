import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class BallzWhiskersEvidence(unittest.TestCase):
 def test_complete_outer_jitter_and_raster_bodies(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  for va,n,h in [(0x458f00,201,'dec2a193b745a62f03f2b0d998ebfabb33c73245b0112e2a146e0f176536b930'),(0x467e50,438,'22b7732cd4e4f086788eb070e5e7a768fcc99f5a883f0051b5c3bd9409964d78'),(0x467bf0,606,'7664aa0beaa985ace293db840b6283a22ee144a0155fb740c9118a4841c67f85')]:
   self.assertEqual(hashlib.sha256(exe.get_data(va-0x400000,n)).hexdigest(),h)
  self.assertEqual(struct.unpack('<I',exe.get_data(0x1aa354,4))[0],0x4098f0)
  self.assertEqual(exe.get_data(0x98f0,1),b'\xc3')
