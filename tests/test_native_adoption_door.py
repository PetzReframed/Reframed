import os,unittest,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class DoorEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab';cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_outer_and_geometry_source(self):
  for a,n,h in [(0x4e71f0,292,'e92a2d0cfc0e46089669dd658b6e90e9a7588fa84df720da34b553eb3d955f6d'),(0x4e7360,417,'009241ef1c66001e36964cd992efc4bcf18aaf2eb6712155a309d293a53e23d3'),(0x4e7a10,590,'99851a9a79ff6027177e78c66b2a94213e6c8fdc9b9f77d1d51bd27e493390e4')]:self.assertEqual(hashlib.sha256(self.read(a,n)).hexdigest(),h)
 def test_door_and_adoption_identity_host_and_draw_dispatch(self):
  for table,idbody in [(0x5bad18,0x4e7320),(0x5b9e98,0x4dd280)]:
   for slot,target in [(0x10,0x4b2670),(0x188,idbody),(0x190,0x4206d0),(0x1f4,0x4a6e00),(0x2c,0x4a8040)]:self.assertEqual(struct.unpack('<I',self.read(table+slot,4))[0],target)
  for table in [0x5bace4,0x5b9e64]:self.assertEqual(struct.unpack('<I',self.read(table+0x1c,4))[0],0x519180)
  self.assertEqual(self.read(0x4e7320,5),bytes.fromhex('66b8cc00c3'));self.assertEqual(self.read(0x4dd280,5),bytes.fromhex('66b8c800c3'))
  self.assertEqual(struct.unpack('<ii',self.read(0x5baff8,8)),(-304,0x3b68));self.assertEqual(struct.unpack('<ii',self.read(0x5baff0,8)),(-4,0x864))
 def test_original_resource_strings(self):
  for address,text in [(0x64ac8c,b'Door'),(0x64a6ac,b'DoorA'),(0x64ac68,b'LockA'),(0x64ac70,br'\Art\Sprites\%s\%sDoor.spr'),(0x64ac44,br'\Art\Sprites\Door\Sounds_Door.txt')]:self.assertEqual(self.read(address,len(text)+1),text+b'\0')
if __name__=='__main__':unittest.main()
