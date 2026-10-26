import hashlib,os,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class ShellStartupEvidence(unittest.TestCase):
 def test_complete_outer_and_reused_option_string_wrappers(self):
  pe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for address,size,digest in [(0x4795c0,1405,'7dc9aa18253b3c0aa215dfe2a63d924a5c46a03c499df071773b5c1924499483'),(0x478060,39,'fef356b83259cb269fd0f8999fd5099ab0643a78203522021cc243f2d8e397c0'),(0x478100,30,'c4504bfe16a075af2c3003ca7635418a519962440ecede8dcc476b9f821e73fc'),(0x478120,40,'4edfbfb3ad302cdffa8da0a5f09e1231ff3dafc906a70baf79ff3327b07c9aae'),(0x441950,34,'032919c2f3e1e7e976045a0977723e3416793f44f0771a4a567cd95294e9d717')]:self.assertEqual(hashlib.sha256(pe.get_data(address-0x400000,size)).hexdigest(),digest,hex(address))
  for address,text in [(0x641524,'Playpen Wallpaper'),(0x641450,'Petz Root Path'),(0x64150c,'Petz Full Program Name'),(0x6417d0,'First Time Run'),(0x6417bc,'Number Conceptions'),(0x6417a8,'Time First Launched'),(0x641794,'Number Times Run'),(0x641538,'Time Last Launched'),(0x6416bc,'Pets in Playpen'),(0x641588,'Search Files First'),(0x641570,'Search Resources First'),(0x641560,'Search Default')]:self.assertEqual(pe.get_data(address-0x400000,len(text)+1),text.encode()+b'\0')
  self.assertEqual(pe.get_data(0x47963e-0x400000,5),bytes.fromhex('e84d050000'))
 def test_complete_extracted_launch_day_block_and_capture_order(self):
  pe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  body=pe.get_data(0x479a88-0x400000,101)
  self.assertEqual(hashlib.sha256(body).hexdigest(),'a9133637566b6260cc68d900a5699b387c6f043444ba68190c74ff0c2dbc8764')
  self.assertEqual(pe.get_data(0x479abe-0x400000,7),bytes.fromhex('8b5424188b581c'))
  self.assertEqual(pe.get_data(0x479ad3-0x400000,5),bytes.fromhex('e8f8f80500'))
