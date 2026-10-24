import os,unittest
from pathlib import Path
from hashlib import sha256
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original EXE required')
class ApplicationPrerequisiteEvidence(unittest.TestCase):
 def test_full_bodies_and_window_imports(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for address,size,digest in [(4218256, 238, '9f5c02c4876dbdc7f8a32f31df41defe9fcaf49ea603ad50a21e79aa8d259055'), (4218656, 197, '3f55c463391fed5b561afc43f65eb1c2fcd1d8adf4f7812a72ba7d1eb1433f13')]:self.assertEqual(sha256(p.get_data(address-0x400000,size)).hexdigest(),digest)
  imports={s.address:s.name for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
  for address,name in [(0x5a7488,b'LoadIconA'),(0x5a7500,b'LoadCursorA'),(0x5a7504,b'RegisterClassA'),(0x5a7508,b'CreateWindowExA'),(0x5a735c,b'atol')]:self.assertEqual(imports[address],name)
  self.assertEqual(p.get_data(0x23accc,80).split(b'\0')[0],b'Petz 5 Shell Window Class by PF.Magic')
  self.assertEqual(p.get_data(0x23b024,4),b'/sp\0')
