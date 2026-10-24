import os,unittest,struct
from pathlib import Path
from hashlib import sha256
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original executable')
class PictureFrameBitmapEvidence(unittest.TestCase):
 def test_complete_outer_and_bitmap_dependencies(self):
  pe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for address,size,digest in [(0x43a180,141,'b2a6fc4b66628f7a8787ab59d47d1e0df34e817295acb0284d3785d46f84b73b'),(4849376, 117, 'b000227110c399d53f347a7a58dfd22e4c1c40f502bf1f5a09df4a9bf88272fd'), (4848816, 553, '51b0ce43b7f128d2978644a22102a1b150ae125b01ff67086734f310bcd487d2'), (4416688, 172, 'b82b8536f269938f7c5b8ff0bdd4555621d91b4488178db96580fb0788c1d9dc'), (4416864, 192, '4747d14472a4b547d17f7f6dd7719a8e957c797a5181c8a5263eb1c4412d6ebf'), (4417568, 1687, 'f5918224c6c81ad56de17ad3b2806dd0f38d34abf21066634cf6fc160797bc38'), (4524064, 560, 'ad9ed5243a34ae2091949e00c98185b5b5b26706eff0ef8945cbeefd99c32deb'), (4428576, 43, 'a796d959e5b60c9c8803132aef4aea77eee528da9309e88c240c3242b64ce2d2'), (4370048, 32, 'ef850fe747d4988a9c25ce9696cb42512d3d49e3649534ac3881a170065cbe00'), (4375824, 51, '80ccfdb20087dd68fcedfb0cb0737bd8a8f0692e414d779296c6aa7f41ba9c87')]:self.assertEqual(sha256(pe.get_data(address-0x400000,size)).hexdigest(),digest)
  for slot,target in [(0x2f4,0x49fcb0),(0x2f8,0x49fee0)]:self.assertEqual(struct.unpack('<I',pe.get_data(0x1b1998+slot,4))[0],target)
  self.assertEqual(struct.unpack('<I',pe.get_data(0x1a8a54+0x18,4))[0],0x450820)

 def test_original_fill_and_destination_stride_defects(self):
  pe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for address,hexbytes in [(0x45096a,'8bc399f7fe83f808747383f8180f85'),(0x450914,'03f28b1703f18bcf'),(0x436a25,'8b50088b088b7c24202bd18b4c24280faf5424108bc183c2032bc783e2fc0faf4424102bd0')]:self.assertEqual(pe.get_data(address-0x400000,len(bytes.fromhex(hexbytes))),bytes.fromhex(hexbytes))
