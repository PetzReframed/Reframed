import os,struct,hashlib,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class MouseActivityEvidence(unittest.TestCase):
 def test_complete_gate_and_mouse_peer_and_shell_children(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));data=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(data(0x52de50,351)).hexdigest(),'e39cb421df37ed557ec1ef8f0d6376a3cea70f13ba35e5d7c9daac5a125692ad')
  for slot,target in [(0x4a0,0x52de50),(0x43c,0x4cc200),(0x45c,0x4cc220)]:self.assertEqual(struct.unpack('<I',data(0x5b7124+slot,4))[0],target)
  self.assertEqual(data(0x4cc200,25),bytes.fromhex('8a815c3d000084c0740332c0c3e8dec1faff8a80ef030000c3'))
  self.assertEqual(data(0x4cc220,17),bytes.fromhex('8b15c0a766008b420c3bc175038b421cc3'))
  self.assertEqual(struct.unpack('<d',data(0x5b9db0,8))[0],0.000011574074074074073)
  imports={x.address:x.name for lib in p.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
  self.assertEqual(imports[0x5a740c],b'time');self.assertEqual(imports[0x5a742c],b'difftime')
