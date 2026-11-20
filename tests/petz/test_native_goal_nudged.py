import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class NudgedEvidence(unittest.TestCase):
 def test_complete_executor_and_descriptor(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(struct.unpack('<I',r(0x5be6f4,4))[0],0x544c50);raw=r(0x544c50,55);self.assertEqual(hashlib.sha256(raw).hexdigest(),'09ef3f3b9371bef1c78cbf2b8da7bede4eb00ec928526bba7604ac05f630c987')
  c={i.address:(i.mnemonic,i.op_str)for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(raw,0x544c50)}
  for a,w in {0x544c56:('mov','ecx, dword ptr [eax + 0x34]'),0x544c59:('mov','byte ptr [eax + 0x139], dl'),0x544c66:('jle','0x544c84'),0x544c6b:('jg','0x544c84'),0x544c77:('mov','byte ptr [eax + 0x138], dl'),0x544c7d:('mov','dword ptr [eax + 0x44], 0x3d')}.items():self.assertEqual(c[a],w)
