import hashlib,os,struct,unittest
from pathlib import Path
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original game required')
class BannerSpriteSource(unittest.TestCase):
 def setUp(self):
  import pefile
  path=Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'
  self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  self.pe=pefile.PE(str(path))
 def data(self,address,size):return self.pe.get_data(address-0x400000,size)
 def test_complete_bodies_and_constructor_unwind(self):
  for start,end,digest in [(0x4b3d10,0x4b3eb5,'5bad8f59e398cff2f99237f9744c6c47d5739c84d45b81c2a6a3f4125732f9a7'),(0x4b3f10,0x4b3f7e,'4bf746125c823125d1f7d92860b2182382a295c789fe9f4353880acbb040427e'),(0x5992c0,0x5992dd,'2af624a0359cc3ba31fa55063e3d194b8feab49405713210f437ba6d445c1314')]:
   self.assertEqual(hashlib.sha256(self.data(start,end-start)).hexdigest(),digest)
  self.assertEqual(self.data(0x5dd210,8),struct.pack('<II',0xffffffff,0x5992c0))
 def test_tables_strings_and_inherited_virtual_targets(self):
  for address,target in [(0x5b60a0+0x68,0x420c90),(0x5b60a0+0x1fc,0x4a7e70),(0x5b60a0+0x200,0x4a7ef0),(0x5b60a0+0x1f4,0x4a6e00),(0x5b60a0+0x188,0x4b3ec0),(0x5b60a0+0x10,0x4b2670),(0x5b606c+0x1c,0x519180),(0x5b605c+4,0x420910),(0x5b605c+8,0x4b3af0),(0x5b60a0+0x208,0x4a83a0),(0x5b60a0+0x160,0x420620)]:self.assertEqual(struct.unpack('<I',self.data(address,4))[0],target)
  self.assertEqual(self.data(0x4b3ec0,5),bytes.fromhex('66b86500c3'))
  self.assertEqual(self.data(0x4b2670,3),bytes.fromhex('32c0c3'))
  self.assertEqual(self.data(0x519180,3),bytes.fromhex('c20800'))
  self.assertEqual(self.data(0x5b637c,16),struct.pack('<iiii',-4,0xa84,-0x130,0x3d88))
  for address,text in [(0x658824,b''),(0x648124,b'Banner'),(0x648100,b'\\Art\\AutoBuild\\BCycle_Global.txt'),(0x6480dc,b'\\Art\\AutoBuild\\BEvent_Global.txt')]:self.assertEqual(self.data(address,len(text)+1),text+b'\0')
