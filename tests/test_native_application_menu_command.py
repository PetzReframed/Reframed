import os, unittest
from pathlib import Path
from hashlib import sha256
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'original EXE required')
class ApplicationMenuCommandEvidence(unittest.TestCase):
 def test_command_body_exit_branch_and_import(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(sha256(p.get_data(0x46b0,0x73e)).hexdigest(),'1cd9ea695ce04c0b975130ba1235f4963fab9685acdeddb4b68ecf2d91a158f4')
  self.assertEqual(p.get_data(0x49ae,8),bytes.fromhex('6a006a006a10e837'))
  names={i.address:i.name for d in p.DIRECTORY_ENTRY_IMPORT for i in d.imports}
  self.assertEqual(names[0x5a755c],b'PostMessageA')
  self.assertEqual(p.get_data(0x477a,6),bytes.fromhex('81fe234e0000'))
