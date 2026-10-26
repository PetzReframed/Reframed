import hashlib,os,unittest
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class LnzObjectConstructionEvidence(unittest.TestCase):
 def test_complete_constructor_descriptor_and_eh(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n)
  for a,n,d in [(0x4c7100,250,'88f07a82746550063545fb2223866f2799e0202dc5fc49ff7476c591c985be00'),(0x46d910,35,'9fc848752fc68343f4f89270c9ed93c1147073014b61441e646819bd540f0654'),(0x599f50,71,'6bd764f6913d049a79dc6c887653f3c51863c568bc372acf18365b4790b71d0a')]:self.assertEqual(hashlib.sha256(r(a,n)).hexdigest(),d)
  c={i.address:(i.mnemonic,i.op_str)for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(r(0x4c7100,250),0x4c7100)}
  for a,w in {0x4c7156:('mov','dword ptr [esi + 0x5a75c], ebx'),0x4c7184:('mov','byte ptr [esp + 0x20], 3'),0x4c71ac:('mov','byte ptr [esp + 0x24], 4'),0x4c71bd:('mov','dword ptr [edi + 0xdd4], 2'),0x4c71d5:('mov','dword ptr [esi + 0x5a760], edi')}.items():self.assertEqual(c[a],w)
