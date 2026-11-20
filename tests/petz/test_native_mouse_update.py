import os,struct,unittest
from pathlib import Path
from hashlib import sha256
from server.petz.assets import PeFile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original EXE required')
class MouseUpdateEvidence(unittest.TestCase):
 def test_complete_bodies_and_captured_slots(self):
  p=PeFile(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe')
  def read(a,n):
   o=p.rva_offset(a-0x400000,n);return p.data[o:o+n]
  self.assertEqual(sha256(p.data).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  for a,n,d in [(0x4cb850,541,'91654fff7553740e230abe2fe50d440739de04e97fc224ebe325ba1ba8d2c595'),(0x4cb610,33,'f1fb7ce3b05738399d9f0a54b0133bf8b8a026b563c4bcd1c7026f2cc43da085'),(0x4cb640,50,'7fb8c2f6d56fe359ee96daf6cd97b07fecd235754a6d4c83f0de029c5229763c'),(0x48fd00,14,'b2f3464f308a615bed2dbade0b68085585731b5f26ede002e7bcf4185f864b11')]:self.assertEqual(sha256(read(a,n)).hexdigest(),d)
  for a,v in [(0x5b73e0,0x4cb610),(0x5b755c,0x4cb640),(0x5b748c,0x4b5ed0),(0x5b70f8,0x4cb850),(0x5b7aa4,0x48fd00),(0x5b70cc,0x48fd00),(0x5b722c,0x47f4a0)]:self.assertEqual(struct.unpack('<I',read(a,4))[0],v)

 def test_mouse_inherited_shift_sprite_callbacks_and_complete_bodies(self):
  p=PeFile(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe')
  def read(a,n):
   o=p.rva_offset(a-0x400000,n);return p.data[o:o+n]
  for slot,target in [(0x108,0x47f4a0),(0x3c,0x4a8180),(0x10c,0x47f510),(0x28,0x420c10),(0x44,0x420840),(0x48,0x4207b0),(0x40,0x4a82b0)]:self.assertEqual(struct.unpack('<I',read(0x5b7124+slot,4))[0],target)
  for a,n,d in [(0x47f4a0,110,'4888e5e0b6b61053e22efec94f126d13e42cc78c36e5d46e0fe859e5dc20d904'),(0x47f510,23,'6f5b169e610077067d4d602b677bac6cafad9bc019279e4b2cee7b894f6c5a4e')]:self.assertEqual(sha256(read(a,n)).hexdigest(),d)
  # Owner +3c runs after EDI child and EBX child-table capture; held pointer is reloaded after +48.
  self.assertEqual(read(0x47f4ba,15).hex(),'8b068d4c2408538b1f518bceff503c')
  self.assertEqual(read(0x47f4f2,22).hex(),'8b8efc3200008b0681c1600100006a00518bceff5044')
