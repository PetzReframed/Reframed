import os,unittest
from pathlib import Path
from hashlib import sha256
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original EXE required')
class BehaviorRegistryLifetimeEvidence(unittest.TestCase):
 def test_three_complete_constructors_exits_and_loader_guard(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(sha256(p.get_data(0x10bb20,0x143)).hexdigest(),'6d58b90cdb929c36e55e02f752a09a6b93434f25155c88aecb10cf713d7eb8b5')
  section=next(s for s in p.sections if s.Name.rstrip(b'\0')==b'.data')
  self.assertGreaterEqual(0x26b0b8,section.VirtualAddress+section.SizeOfRawData);self.assertLessEqual(0x26b0b9,section.VirtualAddress+section.Misc_VirtualSize)
