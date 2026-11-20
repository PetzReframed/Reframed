import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class SleepTogetherGeometryEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_bodies_and_abi(self):
  for a,n,digest in [(0x4b7610,57,'bde835c550b66522757691a288e80bd0890d87e9ec48735d12c146e375179060'),(0x4b7800,184,'fc3cd38ec8acc2c51d808e08d4c31d3b93b0def385bf823af6e9dbae34a7892e'),(0x469be0,45,'0c853ac1fb383443400a4432bc4749037d2834f47353ec47befe140366a2dc93')]:
   raw=self.read(a,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),digest);ins=list(self.audit.dis.disasm(raw,a));self.assertEqual(ins[-1].address+ins[-1].size,a+n);self.assertEqual(ins[-1].mnemonic,'ret')
  self.assertEqual(self.read(0x4b78b5,3),bytes.fromhex('c21c00'))
  ins={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x4b7800,184),0x4b7800)}
  for a,w in {0x4b7800:('sub','esp, 8'),0x4b7863:('call','dword ptr [edx + 0x37c]'),0x4b7877:('call','dword ptr [edx + 0x10]'),0x4b78a3:('mov','ecx, dword ptr [esp + 0x18]'),0x4b78a7:('mov','edx, dword ptr [esp + 0x1c]')}.items():self.assertEqual(ins[a],w)
 def test_all_breed_bindings(self):
  for slot,address in [(0x3d0,0x4b7610),(0x3e0,0x4b7800)]:
   for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',self.read(table+slot,4))[0],address)
   count=0
   for row,pe,_ in self.audit.modules():
    imports={s.address:s.ordinal for d in pe.DIRECTORY_ENTRY_IMPORT for s in d.imports};target=struct.unpack('<I',pe.get_data(row['vtableRva']+slot,4))[0];code=pe.get_data(target-pe.OPTIONAL_HEADER.ImageBase,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(self.audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],address);count+=1
   self.assertEqual(count,32)
