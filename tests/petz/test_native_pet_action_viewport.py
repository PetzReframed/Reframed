import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original source')
class NativePetActionViewportTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests()
 def test_complete_body_and_captured_dispatch(self):
  data=self.audit.exe.get_data(0x10b6b0,841)
  self.assertEqual(hashlib.sha256(data).hexdigest(),'e33d49baa61ab890ad641f0f6b93b35f1016b673c8864bff45ed4781c5a2d44b')
  ins=list(self.audit.dis.disasm(data,0x50b6b0))
  self.assertEqual(sum(i.mnemonic=='call' and i.op_str=='0x4783f0' for i in ins),13)
  self.assertEqual(self.audit.exe.get_data(0x10b9cf,26).hex(),'8b3e8bceff9788040000f6d81bc08bce83c01450ff97b8080000')
 def test_all32_reached_inherited_slots(self):
  slots={0x34:0x48d490,0x38:0x4a80a0,0x84:0x57f980,0xbc:0x480a60,0xac:0x480860,0x3bc:0x4b7510,0x488:0x4cfe30}
  for row,pe,_ in self.audit.modules():
   imports={x.address:x.ordinal for lib in pe.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
   for slot,target in slots.items():
    address=struct.unpack('<I',pe.get_data(row['vtableRva']+slot,4))[0];thunk=pe.get_data(address-0x10000000,6)
    self.assertEqual(thunk[:2],b'\xff\x25');self.assertEqual(self.audit.exports[imports[struct.unpack('<I',thunk[2:])[0]]][1],target,(row['name'],slot))
if __name__=='__main__':unittest.main()
