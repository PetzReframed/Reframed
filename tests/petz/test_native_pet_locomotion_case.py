import os,unittest,struct
from hashlib import sha256
from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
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

 def test_order_body_and_all32(self):
  NativeBreedStartupValuesTests.setUpClass();a=NativeBreedStartupValuesTests()
  for address,size,digest in [(0x490590,368,'af5cc69bd92e741143c373979e095e273921feb571f5c9d559f2474f41c61aae'),(0x490880,141,'b93531f027a23a73f62973b32f1e74400d79004f84997c4005b90c8a56dfcdb9'),(0x4a7a70,320,'dcf52ce41dd8a60a858f45f5cd9d47c75ccc15b3584882e6197b15bbbc824d99'),(0x41b990,359,'be2f8d586f1991ca70b0a9f57665dd3b42fc4fd27d8e3d06e3f847a4ffe58b58')]:self.assertEqual(sha256(a.exe.get_data(address-0x400000,size)).hexdigest(),digest)
  for row,p,_ in a.modules():
   imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports};target=struct.unpack('<I',p.get_data(row['vtableRva']+0x1b8,4))[0];code=p.get_data(target-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(a.exports[imports[struct.unpack('<I',code[2:])[0]]][1],0x4a7a70)

 def test_translation_initializer_constants(self):
  NativeBreedStartupValuesTests.setUpClass();a=NativeBreedStartupValuesTests()
  self.assertEqual(struct.unpack('<d',a.exe.get_data(0x1ab4d8,8))[0],3.141592653589793)
  self.assertEqual(struct.unpack('<d',a.exe.get_data(0x1ab4f0,8))[0],1/128)
  self.assertEqual(a.exe.get_data(0x906d5,7),bytes.fromhex('8904b5708e6600'))
  self.assertEqual(a.exe.get_data(0x90654,7),bytes.fromhex('8904b574926600'))
