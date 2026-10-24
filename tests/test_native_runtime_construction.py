import os,struct,unittest
from pathlib import Path
from hashlib import sha256
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original binaries')
class RuntimeConstructionEvidence(unittest.TestCase):
 def test_complete_controller_runtime_and_comparators(self):
  pe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:pe.get_data(a-0x400000,n)
  for a,n,h in [(0x4bb290,458,'8dc13f50b66c2bdf954a91da8f3574eaa47a8e65097644ad307d23b285ebbb74'),(0x490ef0,72,'4db527a8e5e654ff0f34e4f2ed71c7241c475d421fb72ec864c4d5ab5bdba5e0'),(0x491130,153,'648c9381d5a413ef591f42230eb22936886923dcb6c03dd20d8632644b13e90f'),(0x4bb090,274,'868193637b77dc9e766a905e295c8d15f4e82d30b085b57f27715894a785d2f7'),(0x4d6840,28,'6edc82fbe16e1099bfaf00d2ae161bcaa808f7a19c8986c858c1ae2882ea9887'),(0x4bb5e0,351,'b293c7ff38668c561d66bb4a1d22ec3ef20c4e24329df7c18d74c8ac0a4beeda'),(0x463790,231,'2f754f20c549d30990bfa6e41715c802afe3854dd840f20c91bb505dc90b03eb'),(0x4f1fe0,305,'c00a024603a1d9555a42da93db8702c2ddaa34850b29020358e885bb721241c2'),(0x4bbb70,558,'bb2d5bef1e15d04414a03f9236a7680cd9cde545a9a2bd17daf0ce3bae9f770d'),(0x4bbda0,26,'a26fc59905aa8b3a04353fd995203402829fd3d3ca654909138ff6c460d16c1e'),(0x4bbdc0,89,'9565201c88ad01506c3258711fa9bca136f72e1129be420d58c281bfb101890e'),(0x4bbe20,17,'8a145755ffc465d43cd3e183e449cad7f368e25595dc574422c73a8f97003c38')]:self.assertEqual(sha256(read(a,n)).hexdigest(),h)
  self.assertEqual(struct.unpack('<2I',read(0x5b67e4,8)),(0x478480,0x4bb290))
  self.assertEqual(struct.unpack('<4I',read(0x5bdcf4,16)),(0x406470,0x403300,0x4929b0,0x4098f0))
  self.assertEqual(struct.unpack('<4I',read(0x639b58,16)),(0x4bb090,0x4bb0d0,0x4bb110,0x4bb150))
  self.assertEqual(read(0x648664,len(b'Playscene Editor (c) 2002 Ubi Soft Inc.\0')),b'Playscene Editor (c) 2002 Ubi Soft Inc.\0')
  self.assertEqual(read(0x63bea4,6),b'%s\\%s\0')
  section=pe.get_section_by_rva(0x26a7c0);self.assertGreaterEqual(0x26a7c0-section.VirtualAddress,section.SizeOfRawData);self.assertLess(0x26a7c0+12,section.VirtualAddress+section.Misc_VirtualSize)
  for address,text in [(0x63bdb0,b'\\Resource\\Toyz'),(0x63bd9c,b'\\Resource\\Clothes'),(0x63bd8c,b'\\Resource\\Dogz'),(0x63bd7c,b'\\Resource\\Catz'),(0x63bd6c,b'\\Resource\\Area')]:self.assertEqual(read(address,len(text)+1),text+b'\0')
if __name__=='__main__':unittest.main()


