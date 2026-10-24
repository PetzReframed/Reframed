import unittest,os,hashlib,struct
from pathlib import Path
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original modules required')
class FamilyBehaviorEvidence(unittest.TestCase):
 def test_complete_constructor_copy_clone_and_registration(self):
  import pefile
  root=Path(os.environ['PETZ_GAME_DIR']);sources={'exe':pefile.PE(str(root/'Petz 5.exe')),'env':pefile.PE(str(root/'Resource'/'Area'/'Family Room.env'))}
  for source,rva,size,digest in [('exe', 1158752, 84, 'c13c1750f9965a33be17f8e5ac595c34152b41cce8afd4988f0f27ce96271fe2'), ('exe', 1158848, 138, '91632d511fbb1af9b34f8fb1589cb67197dd21f0d2406e3b5fd070046f0ffa2c'), ('exe', 1158992, 31, 'b763da2b80b98b5bb112f8f52c19ba1ef7652e72c922e96651729c82577c9260'), ('env', 7888, 87, 'cdaa9bbb9f3418d610be8e621df12fb5b8164636a3e609fa441943a1a8e0eab8'), ('env', 7984, 31, '4fc35de737ead754acf22854f707474098dd2572fcc34193389912a2c38585b8'), ('env', 14892, 93, '74d130b086ad4fc11667d6ee287874b85800fb282369679097c6e713b71fe66e')]:self.assertEqual(hashlib.sha256(sources[source].get_data(rva,size)).hexdigest(),digest)
  env=sources['env'];self.assertEqual(struct.unpack('<I',env.get_data(0x9144,4))[0],0x1000917c);self.assertEqual(env.get_data(0x917c,21),b'familyRoom_watchFire\0')
  self.assertEqual(struct.unpack('<4I',env.get_data(0x6d04,16)),(0x10001f30,0x100027d0,0x10001ed0,0x10001f80))

