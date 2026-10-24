import hashlib,os,struct,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeCaseGeometryTests(unittest.TestCase):
 def test_full_geometry_and_canonical_children(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab');pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  for a,n,h in [(0x4e26c0,1226,'a1d0e593cbd7b4076924b535372e1848950b967fb7678235a79a397a676caaad'),(0x4c1c50,12,'b72c879015f97908ac3affb89997e8669e0c1598672d976eca8cce2883a55564'),(0x420aa0,7,'8baf5b8c13282e6db444fc6ea7be5fd1947e5aa8d43caef4487975a88352cd00'),(0x420ab0,13,'c4f84999c9c3737c7c9ffec243b3f7e9e9f4224850a9ccfad3d76f4bc7256a08'),(0x420c10,7,'c8a4788bfca38d1628a6eb7f4fe5ed37089cee8eeb300fa5e6c5627a5beba34f')]:self.assertEqual(hashlib.sha256(read(a,n)).hexdigest(),h)
  for offset,target in [(0x28,0x420c10),(0x238,0x420aa0),(0x23c,0x420ab0),(0x1ac,0x4e26c0)]:self.assertEqual(struct.unpack('<I',read(0x5ba5c8+offset,4))[0],target)
  self.assertEqual(struct.unpack('<I',read(0x5b696c+20,4))[0],0x4c1c50);self.assertEqual(read(0x63e230,6),b'ToyzA\0')

  self.assertEqual(struct.unpack('<I',read(0x5bad18+0x20,4))[0],0x4b2670);self.assertEqual(read(0x4b2670,3),bytes.fromhex('32c0c3'))
