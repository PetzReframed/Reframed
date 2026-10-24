import hashlib,os,struct,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeCaseButtonFramesTests(unittest.TestCase):
 def test_complete_body_and_original_names(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x4e3fd0,270)).hexdigest(),'899e61cca9a12c022b5cf21b484ea905ae8fa11c5ee5e42c98228df5d9579135')
  names=[read(ptr,64).split(b'\0',1)[0].decode('ascii') for ptr in struct.unpack('<10I',read(0x64a8a4,40))]
  self.assertEqual(names,['ButtA','ButtB','ButtC','ButtD','ButtD2','ButtE','ButtF','Scroll_Cursor','ButtIconA','ButtIconB'])

  self.assertEqual(struct.unpack('<2I',read(0x64a89c,8)),(0x63e278,0))
  self.assertEqual(read(0x63e278,7),b'SizeBB\0')
  self.assertEqual(hashlib.sha256(read(0x435010,116)).hexdigest(),'7dc5c95b0d50b71cdf7dc742505d58aafca3224e70371b9c1b956de1b043be7d')
  self.assertEqual(read(0x43501e,4),bytes.fromhex('85db7434'))
  self.assertEqual(read(0x4e42a4,3),bytes.fromhex('8d57fe'))
