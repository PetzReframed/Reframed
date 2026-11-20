import os,unittest,struct
from hashlib import sha256
from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class SocialObjectsEvidence(unittest.TestCase):
 def test_complete384_and_all32(self):
  NativeBreedStartupValuesTests.setUpClass();a=NativeBreedStartupValuesTests();body=a.exe.get_data(0xb6530,1034)
  self.assertEqual(sha256(body).hexdigest(),'242395828f8ae01f528699512140db675325226ffa9c76bccc9c7efb57d2cabe')
  ins={i.address:(i.mnemonic,i.op_str)for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(body,0x4b6530)}
  for address,expected in [(0x4b6741,('call','0x4b9970')),(0x4b67b5,('call','0x4b9780')),(0x4b6804,('call','0x4c11d0')),(0x4b68bb,('call','0x4b9330')),(0x4b68c6,('call','0x481e80')),(0x4b68ed,('call','0x49e130'))]:self.assertEqual(ins[address],expected)
  for row,p,_ in a.modules():
   imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports};target=struct.unpack('<I',p.get_data(row['vtableRva']+0x384,4))[0];code=p.get_data(target-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(a.exports[imports[struct.unpack('<I',code[2:])[0]]][1],0x4b6530)

 def test_canonical_exe_actor_screening_and_adjective_bodies(self):
  NativeBreedStartupValuesTests.setUpClass();a=NativeBreedStartupValuesTests()
  for root in [0x5b7e28,0x5b88c0,0x5b92d8,0x5b5510,0x5b7648,0x5bbe20,0x5b64c8,0x5b9e98,0x5bad18,0x5bcc40,0x5bcf94]:
   for slot,target in [(0x68,0x420c90),(0x18c,0x4206c0)]:self.assertEqual(struct.unpack('<I',a.exe.get_data(root-0x400000+slot,4))[0],target)
