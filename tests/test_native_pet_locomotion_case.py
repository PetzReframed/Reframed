import os,unittest,struct
from hashlib import sha256
from tests.test_native_breed_startup_values import NativeBreedStartupValuesTests
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class LocomotionCaseEvidence(unittest.TestCase):
 def test_full_body_ownership_and_all32(self):
  NativeBreedStartupValuesTests.setUpClass();a=NativeBreedStartupValuesTests();body=a.exe.get_data(0x128c30,811)
  self.assertEqual(sha256(body).hexdigest(),'c0ae721f1d5e531e917adcbf5c52422ad1727ff64acc15579af7ba6b3c1adc62')
  ins={i.address:(i.mnemonic,i.op_str)for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(body,0x528c30)}
  for address,expected in [(0x528c63,('call','0x4e0950')),(0x528c97,('call','0x4acbf0')),(0x528d15,('call','0x4acbf0')),(0x528d52,('call','dword ptr [eax + 0x384]')),(0x528e01,('call','0x59430c')),(0x528f2e,('call','dword ptr [edx + 8]')),(0x528f40,('call','0x463fe0'))]:self.assertEqual(ins[address],expected)
  self.assertEqual(a.exe.get_string_at_rva(0x243ca0),b'.?AVArea@@')
  for row,p,_ in a.modules():
   imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports};target=struct.unpack('<I',p.get_data(row['vtableRva']+0x54c,4))[0];code=p.get_data(target-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(a.exports[imports[struct.unpack('<I',code[2:])[0]]][1],0x528c30)
