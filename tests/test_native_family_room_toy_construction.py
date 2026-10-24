import os,unittest,struct
from pathlib import Path
from hashlib import sha256
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original binaries')
class FamilyRoomToyConstructionEvidence(unittest.TestCase):
 def test_complete_base_and_specialized_constructors(self):
  root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'))
  for address,size,digest in [(0x4eb7d0,186,'40478fa19d6b1b6384de978d65a10d61a3fc97c3f9d306ff97facd57302bc993'),(0x4a0260,176,'96120886a5f4b6f884551231a1235086c74ffb2a12c4096806e965a95dc58dc1'),(0x4a0630,186,'0e57e82a8112f22628ef89ce1e1f33abf0b4b8904ff7450e68bfc030df2bfc73'),(0x495140,196,'bcbfe73705124750cd28e908421e568c1ab13379e85791bbbc4220d4fb283dfd')]:
   self.assertEqual(sha256(exe.get_data(address-0x400000,size)).hexdigest(),digest)
  self.assertEqual(sha256(exe.get_data(0x95be0,0xef)).hexdigest(),'601afa95e131ae63f0ee3ce4dc60ce2ccd5fca2c4fd85effc40e49b95a0414c8')
  clock=pefile.PE(str(root/'Resource/Toyz/Cuckoo Clock.toy'))
  self.assertEqual(sha256(clock.get_data(0x1110,0xde)).hexdigest(),'90be922a4ab0f3c13df3beb33653b18dbe5f0cd49611f1c9663a43c8b135908d')
  self.assertEqual(struct.unpack('<ii',clock.get_data(0x2798,8)),(-0x130,0x3b70))
  self.assertEqual(struct.unpack('<ii',clock.get_data(0x2790,8)),(-4,0x86c))
  for name,rva,digest,vb in [('White Pillow',0x1410,'2ab6c41dc132cd90e48851db1d24afa5bf945e6052459c2b2b398980a912a844',0x27f0),('Blue Pillow',0x1410,'2ab6c41dc132cd90e48851db1d24afa5bf945e6052459c2b2b398980a912a844',0x27f0),('Wool Scratching Post',0x12b0,'6193dd622b5f8ee864748b7caa41cb7a383ef129c77b680a94ab65be184289af',0x2790),('Blue Dog Brush',0x12f0,'28fc8c2d9fc20557d41850a33de6cb10c426ae87c31b799fc9124e3f723a7132',0x2790)]:
   pe=pefile.PE(str(root/'Resource/Toyz'/f'{name}.toy'))
   self.assertEqual(sha256(pe.get_data(rva,256)).hexdigest(),digest)
   self.assertEqual(struct.unpack('<ii',pe.get_data(vb,8)),(-0x130,0x3b38));self.assertEqual(struct.unpack('<ii',pe.get_data(vb-8,8)),(-4,0x834))
if __name__=='__main__':unittest.main()
