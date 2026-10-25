import os,struct,hashlib,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class RendererTableLifetimeEvidence(unittest.TestCase):
 def test_registration_guards_reverse_destructors_and_clear_after_free(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));data=lambda a,n:p.get_data(a-0x400000,n);d=Cs(CS_ARCH_X86,CS_MODE_32)
  for a,n,h in [(0x464150,22,'063ff250603455460ea9ee9b36f382e5ada1821f8b731a70b7aa81c5a2b7a46a'),(0x464170,31,'c8f574149ed16480eafc3935e62a3cc35a01e319b682632981c5febad6b70065'),(0x468010,51,'aa0e1f686277c20942f3651f3ad82fd39a52fec25f30e5ef8b22eb4a9b821eab'),(0x468090,22,'6e1a9913ed721724135ec223cf889df5a72ef03cf679ede3ea8db7138656f0c3'),(0x468050,51,'e0a95d55c7a2a9a3006188a965ee1f33c4d09ba2c252a1fb1921f96221d6c0d4'),(0x4680b0,31,'99dc493d47cc9db2734e7f3dbd95144d8f53c7274e6f7c24363168ae338ec6d2'),(0x4680d0,16,'fcada88a9590417895bac7c28b8275fdf03a83830a6164ce263d92f56244cf74'),(0x482160,26,'de71b7856041bdaab81596c11532506815fc3000ea762bcafe04344dcfc18b36'),(0x594394,128,'ad4389b51c3251df4af8bfbc99c1ab81afb2cef4f8167c1ce0a10c00232869c8')]:self.assertEqual(hashlib.sha256(data(a,n)).hexdigest(),h)
  for a in [0x46415f,0x46803a,0x46809f]:self.assertEqual(next((i.mnemonic,i.op_str) for i in d.disasm(data(a,5),a)),('call','0x59428c'))
  code={i.address:(i.mnemonic,i.op_str) for i in d.disasm(data(0x468050,51),0x468050)}
  self.assertEqual(code[0x468060],('mov','eax, dword ptr [0x663488]'));self.assertEqual(code[0x468067],('mov','byte ptr [0x665609], dl'));self.assertEqual(code[0x468078],('mov','dword ptr [0x663488], 0'))
  instructions={i.address:(i.mnemonic,i.op_str) for i in d.disasm(data(0x594394,128),0x594394)}
  self.assertEqual(instructions[0x5943cb],('dec','dword ptr [ebp + 0x10]'));self.assertEqual(instructions[0x5943d6],('call','dword ptr [ebp + 0x14]'));self.assertEqual(instructions[0x59440e],('call','0x594414'))
