import os,struct,hashlib,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class MouseContactStateEvidence(unittest.TestCase):
 def test_complete_bodies_slots_and_captured_rng(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));data=lambda a,n:p.get_data(a-0x400000,n);d=Cs(CS_ARCH_X86,CS_MODE_32)
  bodies=[(0x4cbde0,0x2c1,'37b3a4837eae7b658e15f494e15efd285f6ed979ebdbaf14049732a0a8ed2c2c'),(0x4cc0b0,0x150,'bc8f2745a1d9d50e1d10c391327b77422a0cabe8b180b747a68d3f286fedac4b'),(0x4cb640,0x32,'7fb8c2f6d56fe359ee96daf6cd97b07fecd235754a6d4c83f0de029c5229763c')]
  for address,length,digest in bodies:self.assertEqual(hashlib.sha256(data(address,length)).hexdigest(),digest)
  for slot,target in [(0x454,0x4cbde0),(0x458,0x4cc0b0),(0x438,0x4cb640),(0x90,0x481340),(0x2c,0x4a8040),(0x220,0x4a86e0)]:self.assertEqual(struct.unpack('<I',data(0x5b7124+slot,4))[0],target)
  code={i.address:(i.mnemonic,i.op_str) for i in d.disasm(data(0x4cbde0,0x2c1),0x4cbde0)}
  self.assertEqual(code[0x4cbdea],('mov','ebp, dword ptr [0x5a73a8]'))
  for address in [0x4cbe7f,0x4cbf4a]:self.assertEqual(code[address],('call','ebp'))
  for address,target in [(0x4cbe66,0x45f0f0),(0x4cbe73,0x45eb20),(0x4cbe96,0x469cd0),(0x4cbeb9,0x481e80),(0x4cc019,0x455140),(0x4cc093,0x4cbbd0)]:self.assertEqual(code[address],('call',hex(target)))

 def test_mouse_swing_slot_and_full_body_target_point_dispatch(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));data=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(struct.unpack('<I',data(0x5b7124+0x128,4))[0],0x4824f0)
  self.assertEqual(hashlib.sha256(data(0x4824f0,0xc6)).hexdigest(),'77355c1b16caf808ba0bbb786080425dc13e7bb6a1c2a827a046925667b3d865')
  for slot,target in [(0x28,0x420c10),(0x34,0x48d490)]:self.assertEqual(struct.unpack('<I',data(0x5b7124+slot,4))[0],target)
  self.assertEqual(data(0x48250b,3),bytes.fromhex('ff5034'))
