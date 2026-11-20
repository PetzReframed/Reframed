import os,unittest,struct
from hashlib import sha256
from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class LocomotionAdjustmentEvidence(unittest.TestCase):
 def test_complete_body_captured_table_and_all32(self):
  NativeBreedStartupValuesTests.setUpClass();a=NativeBreedStartupValuesTests();body=a.exe.get_data(0x128f60,486)
  self.assertEqual(sha256(body).hexdigest(),'f6d240ba41e24808561a562f4fae5bf44ee1fb4af6d9addf99cf52161dd81d6e')
  ins={i.address:(i.mnemonic,i.op_str)for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(body,0x528f60)}
  for address,expected in [(0x528f9f,('mov','ebx, dword ptr [esi]')),(0x528faa,('call','dword ptr [ebx + 0x97c]')),(0x528fc3,('call','dword ptr [edx + 0x97c]')),(0x528fd9,('call','dword ptr [ebx + 0x3dc]')),(0x5290a8,('call','dword ptr [ebp + 0x3dc]')),(0x5290bd,('call','dword ptr [edx + 0x560]')),(0x52910a,('call','dword ptr [edx + 0x558]'))]:self.assertEqual(ins[address],expected)
  for row,p,_ in a.modules():
   imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports};target=struct.unpack('<I',p.get_data(row['vtableRva']+0x550,4))[0];code=p.get_data(target-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(a.exports[imports[struct.unpack('<I',code[2:])[0]]][1],0x528f60)
