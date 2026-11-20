import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class MaltoStateEvidence(unittest.TestCase):
 def test_original_state_body_and_synchronization_getter(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x504e10,826)).hexdigest(),'a677ca32411d50ac1a9873d215a54e4f30a3cb0e3f928fe620b1106b2f0bac1c')
  self.assertEqual(struct.unpack('<I',read(0x5be108+4,4))[0],0x504e10)
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',read(table+0x388,4))[0],0x4b6940)
  self.assertEqual(read(0x4b6940,7),bytes.fromhex('8b81d8010000c3'))
  d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32);code={i.address:(i.mnemonic,i.op_str) for i in d.disasm(read(0x504e10,826),0x504e10)}
  for a,want in {0x504fbf:('cmp','eax, 0x8c'),0x50503c:('call','0x47e620'),0x5050f8:('mov','dword ptr [ecx + 0x38], eax'),0x505122:('mov','byte ptr [eax + 0x490d], 1')}.items():self.assertEqual(code[a],want)
