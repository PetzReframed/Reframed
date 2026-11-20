import os,unittest,struct,hashlib
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class EnterBasketStateEvidence(unittest.TestCase):
 def test_full_body_dispatch_and_direct_children(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests as T
  T.setUpClass();r=lambda a,n:T.exe.get_data(a-0x400000,n)
  for a,n,h in [(0x4f7cd0,0x412,'61279cab04f8a0ec170948cd2687118177d562497ac194bd5b2c48e6eea54938'),(0x47e620,0x1e,'2090f1acd56526d1b0fe6c40080f010090552ebc15cb1a3a45be014bc090371f'),(0x490a00,0x26,'ddcb005b8e33534416629e51f528fb6a37b3e9fe99ec04c32727a2511698d80a')]:self.assertEqual(hashlib.sha256(r(a,n)).hexdigest(),h)
  self.assertEqual(struct.unpack('<I',r(0x5bdddc+4,4))[0],0x4f7cd0)
  self.assertEqual(struct.unpack('<4I',r(0x4f80e4,16)),(0x4f7e77,0x4f7d3c,0x4f7d8a,0x4f7d8a))
  self.assertEqual(r(0x4f7cd0,3),b'\x83\xec\x28')
  self.assertEqual(r(0x4f80df,3),b'\xc2\x0c\x00')
  # Source stores the script-pop result in the former owner argument, outside locals.
  self.assertEqual(r(0x4f7e90,4),b'\x8d\x44\x24\x3c')
