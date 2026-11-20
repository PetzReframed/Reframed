import os,struct,hashlib,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class MouseNavigationStateEvidence(unittest.TestCase):
 def test_complete_state_body_slots_constants_and_unwind(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));data=lambda a,n:p.get_data(a-0x400000,n);d=Cs(CS_ARCH_X86,CS_MODE_32)
  self.assertEqual(hashlib.sha256(data(0x52be40,0x724)).hexdigest(),'d3d17c68a1fbbab9d16d3e36b97c5fa4acdf4e52bed76ad0204f885d21578cd5')
  for slot,target in [(0x474,0x52be40),(0x490,0x52cfe0),(0x498,0x52d1a0),(0x348,0x4b57e0)]:self.assertEqual(struct.unpack('<I',data(0x5b7124+slot,4))[0],target)
  self.assertEqual(hashlib.sha256(data(0x52ac90,23)).hexdigest(),'aaeff00936fd6dcdb0df783dc88f31b840394af3a0bf993b676bdf2c2fdf9258')
  self.assertEqual(data(0x5bf3a8,8).hex(),'182d4454fb211940')
  self.assertEqual(struct.unpack('<d',data(0x5a7678,8))[0],256.0)
  self.assertEqual(struct.unpack('<6I',data(0x5e5ce8,24)),(0xffffffff,0x5a11f0,0,0x5a11f8,0,0x5a1200))
  for address,target in [(0x5a11f3,0x482160),(0x5a11fb,0x405830),(0x5a1203,0x4acbf0)]:self.assertEqual(next((i.mnemonic,i.op_str) for i in d.disasm(data(address,5),address)),('jmp',hex(target)))
  code={i.address:(i.mnemonic,i.op_str) for i in d.disasm(data(0x52be40,0x724),0x52be40)}
  for address,target in [(0x52c0c1,0x463ff0),(0x52c0fd,0x41b6b0),(0x52c137,0x4acbf0),(0x52c2de,0x469be0),(0x52c52b,0x4826c0),(0x52c547,0x463fe0)]:self.assertEqual(code[address],('call',hex(target)))
