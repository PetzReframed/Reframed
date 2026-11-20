import os,struct,unittest
from pathlib import Path
from hashlib import sha256
import pefile

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original modules')
class AdoptionAreaEvidence(unittest.TestCase):
 def test_complete_outer_regions_once_only_and_getsprite(self):
  env=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Area/Adoption Center.env'))
  for address,length,digest in [(0x2820,564,'a120afb2ce38909344db8ac79f37808f614b7787461f1b6c49ce4b6bd268f306'),(0x2b40,454,'88edc2a5af86e410880525d2db06e8a5809526b1871a0011d09ff92718e2cdb0'),(0x2d10,178,'b7eade327a5e9ae230665c92e1e0bd2661e78fc7896fd2e88878731d66ef601e'),(0x3230,305,'a35da63a463e8dcadc539de8c98d316ece12ec9d22e8f97558e1a35041564edb')]:
   self.assertEqual(sha256(env.get_data(address,length)).hexdigest(),digest)
  for offset,target in [(0x1c,0x10002d10),(0x30,0x10002820),(0xf4,0x10002b40)]:
   self.assertEqual(struct.unpack('<I',env.get_data(0x5cc0+offset,4))[0],target)
  for address,name in [(0x8704,b'Milk Bottle'),(0x86f8,b'Yarn Ball'),(0x86f0,b'Bone'),(0x86dc,b'Rubber Star Ball')]:
   self.assertEqual(env.get_data(address,len(name)+1),name+b'\0')
  self.assertEqual(struct.unpack('<5I',env.get_data(0x3364,20)),(0x10003257,0x10003305,0x10003305,0x10003305,0x10003326))
 def test_complete_ledge_constructor_and_move_inside(self):
  exe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for address,length,digest in [(0x4c6b50,142,'447feb7ce6c0d81c46615adc84a4d1acc58ba1efc44ad0acefc7246fd82e34f4'),(0x4c1c60,23,'5a71509cd4ca79f9dfe5adc04f68bf227d612a85a636c47d3ca4f32564215a3f')]:
   self.assertEqual(sha256(exe.get_data(address-0x400000,length)).hexdigest(),digest)
  # Constructor unwind destroys the completed intrusive reference base.
  self.assertEqual(exe.get_data(0x199ee0,8),bytes.fromhex('8b4df0e9e8b9e6ff'))

 def test_host_toy_outer_complete_body_paths_and_rtti(self):
  exe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(sha256(exe.get_data(0xc0a80,0xce)).hexdigest(),'6f1b8ab5ced0452faaeae1fc150f001b79ff6f8f32169a7c588f720bdc887cc3')
  for address,text in [(0x240b10,b'.toy'),(0x248a40,b'\\Resource\\Toyz\\'),(0x2450b0,b'.?AVToySprite@@'),(0x23bf50,b'.?AVXDownload@@')]:
   self.assertEqual(exe.get_data(address,len(text)+1),text+b'\0')
