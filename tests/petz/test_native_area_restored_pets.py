import os,unittest,hashlib
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class AreaRestoreEvidence(unittest.TestCase):
 def test_full_restore_body(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0xaf810,375)).hexdigest(),'67b9a877e3050134e068bec27aa3931eb0cbee62225870993799f8e9b1e21d1a')
  self.assertEqual(p.get_data(0xaf867,6),bytes.fromhex('ff921c090000'))
  self.assertEqual(p.get_data(0xaf8df,6),bytes.fromhex('ff92e4020000'))

 def test_ignored_name_comparison_import_and_literal(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  names={i.address:i.name for dll in p.DIRECTORY_ENTRY_IMPORT for i in dll.imports}
  self.assertEqual(names[0x5a7350],b'_stricmp')
  self.assertEqual(p.get_string_at_rva(0x23b2b0),b'Nursery')
