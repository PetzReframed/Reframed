import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeScriptSpriteAttachmentTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_bodies(self):
  for address,length,digest in [(4943584, 678, '9d9141f779d0c176a55ecdb58ba4e5c928e1ae04cdbda5a33ff8aa6fc26ea08f')]:
   self.assertEqual(hashlib.sha256(self.read(address,length)).hexdigest(),digest)
 def test_native_dispatch_and_null_accessor(self):
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',self.read(table+0x3a0,4))[0],0x4b6ee0)
  self.assertEqual(self.read(0x420d10,7),bytes.fromhex('8b81fc320000c3'))
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:
   for slot,target in [(0x100,0x420d10),(0x10,0x4cfdb0),(0x1c,0x4b2670),(0x20,0x4b2670)]:self.assertEqual(struct.unpack('<I',self.read(table+slot,4))[0],target)
