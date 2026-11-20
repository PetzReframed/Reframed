import hashlib,os,struct,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeCaseSizeTests(unittest.TestCase):
 def test_complete_size_door_bodies_and_literals(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab');pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  for a,n,d in [(0x4e2b90,591,'abfd2b671c16473d76338078b4ecebcf67276442cc9726703d5a9521cbfac450'),(0x4e7f80,184,'1788b64d9e75f3e4253c85f38d9d406801dcc70031bb1931e9f52e2bd7778c11')]:self.assertEqual(hashlib.sha256(read(a,n)).hexdigest(),d)
  self.assertEqual(read(0x64a6ac,6),b'DoorA\0');self.assertEqual(read(0x63b2b0,8),b'Nursery\0')
  self.assertEqual([read(a,7) for a in struct.unpack('<3I',read(0x64a88c,12))],[b'SizeAA\0',b'SizeBA\0',b'SizeCA\0'])
  imports={i.address:i.name for lib in pe.DIRECTORY_ENTRY_IMPORT for i in lib.imports};self.assertEqual(imports[0x5a755c],b'PostMessageA');self.assertEqual(imports[0x5a7350],b'_stricmp')
