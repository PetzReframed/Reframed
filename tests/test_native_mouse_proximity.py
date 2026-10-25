import os,struct,hashlib,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class MouseProximityEvidence(unittest.TestCase):
 def test_full_proximity_bodies_interpolation_and_unwind(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));data=lambda a,n:p.get_data(a-0x400000,n);d=Cs(CS_ARCH_X86,CS_MODE_32)
  for a,n,digest in [(0x52cb60,366,'e81060258b7ab32c2f639e4e4d8a2cecea340974ea8f398a7542e54dbdea1ca7'),(0x52ccd0,233,'af80b5d19d0c94502bfaf38986974affb6599c1b775d4b091f51784c1a617814')]:self.assertEqual(hashlib.sha256(data(a,n)).hexdigest(),digest)
  for slot,target in [(0x484,0x52cb60),(0x488,0x52ccd0)]:self.assertEqual(struct.unpack('<I',data(0x5b7124+slot,4))[0],target)
  self.assertEqual(data(0x490b60,39),bytes.fromhex('8b4c2408568b742408b81f85eb512bce0faf4c2410f7e98bc2c1f8058bc8c1e91f03c103c65ec3'))
  self.assertEqual(struct.unpack('<6I',data(0x5e5d20,24)),(0xffffffff,0x5a1220,0,0x5a1228,0,0x5a1230))
  for a,target in [(0x5a1223,0x482160),(0x5a122b,0x405830),(0x5a1233,0x4acbf0)]:self.assertEqual(next((i.mnemonic,i.op_str) for i in d.disasm(data(a,5),a)),('jmp',hex(target)))
  self.assertEqual(struct.unpack('<d',data(0x5a9570,8))[0],0.5);self.assertEqual(struct.unpack('<d',data(0x5a9578,8))[0],0)
