import os,unittest,struct
from pathlib import Path
from hashlib import sha256
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original EXE required')
class CursorActorDestructionEvidence(unittest.TestCase):
 def test_scalar_wrapper_and_shared_alpo_jump(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(struct.unpack('<I',p.get_data(0x5b64c8-0x400000,4))[0],0x4ba6a0)
  self.assertEqual(sha256(p.get_data(0xba6a0,39)).hexdigest(),'3d754be6fcd3f44c68fa04ce5cdaed131ec91b37db031e44ce8abf43d28d4eab')
  jump=p.get_data(0xe85f0,5);self.assertEqual(jump[0],0xe9);self.assertEqual(0x4e85f5+struct.unpack('<i',jump[1:])[0],0x4a6bf0)
