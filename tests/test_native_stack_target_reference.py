import os,unittest,struct
from pathlib import Path
from hashlib import sha256
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class StackTargetReferenceEvidence(unittest.TestCase):
 def test_opcode_table_and_complete_reference_branch(self):
  e=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for a,n,h in [(4736183, 425, '4bc97116e7c51c5e353eb6813967c1b33d947facedb52eb423269a0fb132c30e'), (4732867, 53, '1eeccdf323622444cc88c634724d1c33634ba11f88ab5df6e60c8946ff0dffec')]:self.assertEqual(sha256(e.get_data(a-0x400000,n)).hexdigest(),h)
  index=e.get_data(0x85450+0x61,1)[0];self.assertEqual(index,57);self.assertEqual(struct.unpack('<I',e.get_data(0x85360+index*4,4))[0],0x4844b7)
  self.assertEqual(e.get_data(0x84573,6),bytes.fromhex('ff9218010000'))

 def test_end_opcode_branches_directly_to_next_command(self):
  e=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  index=e.get_data(0x85450+0x63,1)[0];self.assertEqual(index,0);self.assertEqual(struct.unpack('<I',e.get_data(0x85360+index*4,4))[0],0x48272f)

 def test_completed_locomotion_peer_branch(self):
  e=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(sha256(e.get_data(0x125a11,274)).hexdigest(),'3b5fd2bc7d4c83e0b702ce1e6269b97bacdef3ccbc22558a5d25cc397c3d044d')

 def test_manager_phase_and_live_update_dispatch(self):
  e=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(sha256(e.get_data(0x11bb30,18)).hexdigest(),'8beb5a325094020ee0107eb0218522928b8ac8e052894f4f87bc92715b5daab8')
  self.assertEqual(struct.unpack('<I',e.get_data(0x1bf1ec+0x5c,4))[0],0x51bb30)

 def test_state4_exit_full_sequence(self):
  e=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(sha256(e.get_data(0x1250c4,47)).hexdigest(),'50c039faadd7f579361bfc8a21bc4765ed43b9bb9375676ab37ae16484e59ab3')
