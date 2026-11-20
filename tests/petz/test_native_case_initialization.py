import hashlib,os,struct,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeCaseInitializationTests(unittest.TestCase):
 def test_full_body_and_strings(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab');pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x4e1330,1130)).hexdigest(),'58cea0711d762e9c74342d405c0014f1f0edf78103ba1a90818b6b692d5e9621')
  for address,text in [(0x64aa84,b'Case'),(0x64aa70,b'\\Skinz\\default.bmp'),(0x64a874,b'Case Size'),(0x5ba560,b'Case SkinName'),(0x64a880,b'Case Spot'),(0x64aa4c,b'\\Art\\Sprites\\Case\\Sounds_Case.txt')]:self.assertEqual(read(address,len(text)+1),text+b'\0')
  for offset,target in [(0x190,0x4206d0),(0x1f4,0x4a6e00),(0x2c,0x4a8040)]:self.assertEqual(struct.unpack('<I',read(0x5ba5c8+offset,4))[0],target)
  self.assertEqual(read(0x4e0f00,5),bytes.fromhex('66b8c900c3'))
  for offset,target in [(0x10,0x4b2670),(0x188,0x4e0f00),(0x68,0x420c90),(0x1fc,0x4a7e70),(0x1f8,0x4a7f70)]:self.assertEqual(struct.unpack('<I',read(0x5ba5c8+offset,4))[0],target)
  self.assertEqual(struct.unpack('<I',read(0x5ba594+0x18,4))[0],0x4c08e0);self.assertEqual(struct.unpack('<I',read(0x5ba594+0x1c,4))[0],0x559cd0);self.assertEqual(read(0x559cd0,3),bytes.fromhex('c20800'))
