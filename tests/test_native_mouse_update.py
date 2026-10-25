import os,struct,unittest
from pathlib import Path
from hashlib import sha256
from petz.assets import PeFile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original EXE required')
class MouseUpdateEvidence(unittest.TestCase):
 def test_complete_bodies_and_captured_slots(self):
  p=PeFile(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe')
  def read(a,n):
   o=p.rva_offset(a-0x400000,n);return p.data[o:o+n]
  self.assertEqual(sha256(p.data).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  for a,n,d in [(0x4cb850,541,'91654fff7553740e230abe2fe50d440739de04e97fc224ebe325ba1ba8d2c595'),(0x4cb610,33,'f1fb7ce3b05738399d9f0a54b0133bf8b8a026b563c4bcd1c7026f2cc43da085'),(0x4cb640,50,'7fb8c2f6d56fe359ee96daf6cd97b07fecd235754a6d4c83f0de029c5229763c'),(0x48fd00,14,'b2f3464f308a615bed2dbade0b68085585731b5f26ede002e7bcf4185f864b11')]:self.assertEqual(sha256(read(a,n)).hexdigest(),d)
  for a,v in [(0x5b73e0,0x4cb610),(0x5b755c,0x4cb640),(0x5b748c,0x4b5ed0),(0x5b70f8,0x4cb850),(0x5b7aa4,0x48fd00),(0x5b70cc,0x48fd00),(0x5b722c,0x47f4a0)]:self.assertEqual(struct.unpack('<I',read(a,4))[0],v)
