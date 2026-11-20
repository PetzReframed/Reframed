import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class SleepwalkEvidence(unittest.TestCase):
 def test_complete_body_and_all_phase_targets(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(struct.unpack('<I',r(0x5be8c0,4))[0],0x54bb50)
  raw=r(0x54bb50,971);self.assertEqual(hashlib.sha256(raw).hexdigest(),'bed4eaeede5c4cfffdead0ad2bce1f2c21a593956fb2b5521a831ce81935fddc')
  table=r(0x54bf1c,20);self.assertEqual(hashlib.sha256(table).hexdigest(),'ac6e3e6ec957dd0dfdde49264d87f0718d4e23f6f82f9676cb3a1112ffcc9b7e')
  self.assertEqual(struct.unpack('<5I',table),(0x54bc8e,0x54bca3,0x54be5a,0x54beee,0x54bf06))
  code=list(capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(raw,0x54bb50));self.assertEqual(code[-1].address+code[-1].size,0x54bf1b)
  for text in ['dword ptr [eax + 0x958]','dword ptr [esi + 0x44], 0x16']:
   self.assertTrue(any(i.op_str==text for i in code),text)
