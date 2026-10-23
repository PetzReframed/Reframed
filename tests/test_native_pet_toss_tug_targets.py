import unittest,os,hashlib,struct
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original EXE')
class TossTugTargetsEvidence(unittest.TestCase):
 def test_complete_bodies_and_canonical_slots(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));c=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32)
  for slot,address,size,digest in[(0x878,0x5748d0,739,'10b432e63d829bc59c507530e5ad35d9568664215c28ef87ebf63c9d966030bd'),(0x87c,0x574bc0,731,'3ff6df6eaeb5443406330f59d8b3fca62065f6f53daae6833d03fca335c80abe')]:
   data=p.get_data(address-0x400000,size);self.assertEqual(hashlib.sha256(data).hexdigest(),digest);ins=list(c.disasm(data,address));self.assertEqual(ins[-1].mnemonic,'ret');self.assertEqual(sum(i.mnemonic=='call' and i.op_str=='dword ptr [edx + 0x83c]' for i in ins),2)
   for table in[0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',p.get_data(table+slot-0x400000,4))[0],address)
