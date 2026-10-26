import hashlib,os,struct,unittest
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class EndFloorPlayEvidence(unittest.TestCase):
 def test_complete_helpers_and_virtual_targets(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n)
  for a,n,h in [(0x57cf70,67,'a87d0d9b7ae7003ddde3357938bd3dcd51ce47f600407fbc536fad676b62f2dd'),(0x51bf10,73,'3053cd699de3da24396e5e7824479790debccceb9d6f81bb166dc2acbb611a54')]:
   raw=r(a,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),h)
   instructions=list(capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(raw,a));self.assertEqual(instructions[-1].address+instructions[-1].size,a+n);self.assertEqual((instructions[-1].mnemonic,instructions[-1].op_str),('ret','4'))
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',r(table+0x620,4))[0],0x57cf70)
  for slot,target in [(0x2c,0x51bf10),(0x24,0x51baf0),(0x14,0x51b520),(0x5c,0x51bb30)]:self.assertEqual(struct.unpack('<I',r(0x5bf1ec+slot,4))[0],target)
