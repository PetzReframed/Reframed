import hashlib,os,struct,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeCaseOptionsTests(unittest.TestCase):
 def test_full_bodies_and_default_lists(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab');pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  for a,n,h in [(0x4e49f0,1165,'3948e59e5303087dfc79d58bd03c4c4938a39e40735d7ed66a4cb3f66275cd9f'),(0x4e5110,194,'265e132be24fb554f0938428b85b4e6b820aa3f520921cf6434f3a9a7538e63d'),(0x4e51e0,232,'8f87fc48f7dc228bc924ca07ab86c169cb02193ad008d95651606d05c230a63f'),(0x4e52d0,39,'40cfcd06c388b103c47c7f11e73c057427ca8ad1eab0457d4e24d5a7f3faa967'),(0x41e080,183,'1496091f3cfade33dbb8110e290bb9c4669c048f436b13514d9e8fb6eb4244da'),(0x41e140,139,'f72bb7085bbdcc8ee47fa34206d1a43e2863497a29872009a29b42f2f5dfdb1e'),(0x477fd0,132,'debb1c2cf6084d1b808554094fb805fcd83d7b7a6727f3afe4b2b56b05acf561'),(0x4c9130,11,'bf7a57899780b2ca602b84a6b9091824744e258ee50ba17a18bf2073aa771f85')]:self.assertEqual(hashlib.sha256(read(a,n)).hexdigest(),h)
  common=['Auto-Rolling Ball','Tennis Ball','Daisy Seeds','Jingle Ball','Music Box','Tulip Seeds','Water Spray Bottle','Cheese']
  for address,indices in [(0x64a8ec,[0,2,3,4,5,6,7]),(0x64a908,[0,1,2,4,5,6]),(0x64a8cc,list(range(8)))]:
   pointers=struct.unpack('<'+str(len(indices))+'I',read(address,len(indices)*4));actual=[read(p,100).split(b'\0')[0].decode('ascii') for p in pointers]
   self.assertEqual(actual,['\\Resource\\Toyz\\'+common[i]+'.toy' for i in indices])
  # The intervening PUSH3 shifts [ESP+18] from count to the backing pointer.
  self.assertEqual(read(0x4e4ca7,32).hex(),'8b4424186a038bd0b9d0586600c1e20603d08b442418c1e20252506850a55b00')
  self.assertEqual(read(0x5ba540,14),b'Case ListSize\0');self.assertEqual(read(0x5ba550,14),b'Case NameInfo\0')
  self.assertEqual(read(0x63e158+8,len(b'.?AVPetz5Filmstrip@@\0')),b'.?AVPetz5Filmstrip@@\0')
