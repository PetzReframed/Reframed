import os,unittest,struct
from pathlib import Path
from hashlib import sha256
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original EXE required')
class ShellLabelLifetimeEvidence(unittest.TestCase):
 def test_complete_constructor_exit_destructor_and_first_pair_unwind(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(sha256(read(0x4d66e0,0x13e)).hexdigest(),'c4a4089ea562ae82e347b370191e8bf1fe1e92d0bf355623d8b45036d40ae338')
  self.assertEqual(sha256(read(0x59b0d0,0x32)).hexdigest(),'26d921dde5a3b4dd248ab8536bdfe8cf4501ec21c6ba245d4e96800d47d7d492')
  self.assertEqual(struct.unpack('<iI',read(0x5df1b0,8)),(-1,0x59b0d0));self.assertEqual(struct.unpack('<iI',read(0x5df1d8,8)),(-1,0x59b0f0))
  section=next(s for s in p.sections if s.Name.rstrip(b'\0')==b'.data');self.assertGreaterEqual(0x26a980,section.VirtualAddress+section.SizeOfRawData);self.assertLessEqual(0x26a981,section.VirtualAddress+section.Misc_VirtualSize)
