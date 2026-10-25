import hashlib,os,struct,unittest
from pathlib import Path
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original game required')
class BitmapRenderingSource(unittest.TestCase):
 def test_complete_body_constructor_and_native_unwind(self):
  import pefile
  path=Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'
  self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  pe=pefile.PE(str(path));data=lambda a,n:pe.get_data(a-0x400000,n)
  for a,b,h in [(0x45a960,0x45ac37,'79759ecbf28f84631aba430d464aeb123335f65b7fa61cd57ffebb2b96acd697'),(0x45ac37,0x45ac78,'efcb982b367933fe005eec01d8113f4ba95b4e9316ebbb686f0873e31b1f4223'),(0x455100,0x45513d,'bc0f6e55901e3a016361df90d13c5bca3a051592b352fe5e1eb9b794572b14ff'),(0x596040,0x59606b,'67dd86053cf270fab202498f57a4fb01d6b5795aa418109eed40330c458e3a95'),(0x5d9b70,0x5d9be0,'fa89f9581f017fca11034940976ce44663436addb69cc89198325bfd17090c32')]:self.assertEqual(hashlib.sha256(data(a,b-a)).hexdigest(),h)
  self.assertEqual(struct.unpack('<III',data(0x5d9b70,12)),(0x19930520,5,0x5d9b90))
  self.assertEqual(struct.unpack('<IIII',data(0x5d9bd0,16)),(0,0x63abc0,0,0x45ac37))
