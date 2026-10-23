import os,hashlib,struct,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class AdoptionAreaUpdateEvidence(unittest.TestCase):
 def test_complete_env_update_and_base_dispatch(self):
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Resource/Area/Adoption Center.env'));e=pefile.PE(str(root/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x2dd0,867)).hexdigest(),'d36f435fe1fce4d387d680e8bc51bd6f7ed0711c713e691193dfc9a3690663a0')
  self.assertEqual(struct.unpack('<I',p.get_data(0x5cc8,4))[0],0x10002dd0)
  imports={x.address:x for d in p.DIRECTORY_ENTRY_IMPORT for x in d.imports};exports={x.ordinal:x.address+0x400000 for x in e.DIRECTORY_ENTRY_EXPORT.symbols}
  self.assertEqual(exports[imports[0x10005508].ordinal],0x4addf0)
  self.assertEqual(exports[imports[0x10005504].ordinal],0x490bc0)
