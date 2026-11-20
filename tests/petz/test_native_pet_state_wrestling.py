import hashlib,os,struct,unittest
from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class WrestlingEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):NativeBreedStartupValuesTests.setUpClass();cls.audit=NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_states_helpers_and_tables(self):
  for a,n,h in [(0x581fa0,914,'144f6d3785f8b85efa78e8e24cedc1c0af375161e84a8edf0e0831c12c989a71'),(0x5823e0,728,'f4ae554aec7459b5b16f32a897c6aca0f620c422d5731833953b7e10209aaca6'),(0x582a00,109,'7caded0af82afb83482857796959d789e15a34aa3ff275802563c6f6b998ecc1'),(0x582a70,191,'e9cef45678b763c91693bc6d7265110dcf53e2c1ab85e737c7eab0834a17e3b2'),(0x582b30,142,'e7ee8ef8ac81b36f1ca29c8a85fc5d46cee93781209556db271596927c8ab85c')]:
   raw=self.read(a,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),h);ins=list(self.audit.dis.disasm(raw,a));self.assertEqual(ins[-1].mnemonic,'ret');self.assertEqual(ins[-1].address+ins[-1].size,a+n)
  self.assertEqual(hashlib.sha256(self.read(0x582bc0,64)).hexdigest(),'61b9cd21b8dae77d78813e5ba48499e7a705b140e31dcde6193c9d45d0ef177c')
  for table,body in [(0x5bf834,0x581fa0),(0x5bf844,0x5823e0)]:self.assertEqual(struct.unpack('<I',self.read(table+4,4))[0],body)
 def test_all32_breed_helpers_and_state_queries(self):
  slots={0x62c:0x582a00,0x630:0x582b30,0x638:0x582a70}
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:
   for slot,body in slots.items():self.assertEqual(struct.unpack('<I',self.read(table+slot,4))[0],body)
  count=0
  for row,pe,_ in self.audit.modules():
   imports={s.address:s.ordinal for d in pe.DIRECTORY_ENTRY_IMPORT for s in d.imports}
   for slot,body in slots.items():
    target=struct.unpack('<I',pe.get_data(row['vtableRva']+slot,4))[0];code=pe.get_data(target-pe.OPTIONAL_HEADER.ImageBase,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(self.audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],body)
   count+=1
  self.assertEqual(count,32)
