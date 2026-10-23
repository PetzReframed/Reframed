import os,unittest,hashlib,struct
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class SurfaceMapEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab';cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_bodies(self):
  for a,n,h in [(5156848, 305, '2574bbc886aeb00e97a96bba532c61bb5a35debd46a5d1aa875d0ca4fef05ac1'), (4789440, 120, '94859a3182859aa8addf6416ca02a422a1068880dc7fe2d5c9ba39016ccd448e'), (5156496, 79, '6c0434f0688a0c27e206a1c7b00b48f247fa833434b4dc1d0aaba5c472a4ffee')]:self.assertEqual(hashlib.sha256(self.read(a,n)).hexdigest(),h)
 def test_binary_mode_and_read_order(self):
  self.assertEqual(self.read(0x63b79c,3),b'rb\0');self.assertEqual(struct.unpack('<I',self.read(0x5bc124,4))[0],0x4eae90)
  instructions={i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(self.read(0x4914c0,120),0x4914c0)}
  self.assertEqual(instructions[0x49150c],('rep movsd','dword ptr es:[edi], dword ptr [esi]'))
  self.assertEqual(instructions[0x49151d],('call','0x442700'))
  self.assertEqual(instructions[0x491522],('mov','eax, dword ptr [ebx + 0x14]'))
if __name__=='__main__':unittest.main()
