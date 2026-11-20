import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable and breed modules required')
class LifecycleServicesEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_reused_bodies_and_birth_trait_receivers(self):
  for a,n,digest in [(0x57e3b0,85,'1306552a86f14f91fb203d34135eecd674cad720d5f449cd35ad8a006cde5196'),(0x4a80a0,213,'9c4f8da668dfd40ef510822d217c3ae15e073081c697525c5edbd61dee8f2fbc'),(0x4cf150,69,'57193d01f3b923d914230d0d99bf134cf7860f9d11ddbf99a4fc3f30422743b1'),(0x45b6c0,20,'10d1b788c9f77fd13c0e29242cb4113d42bf3f9bc6590df674e14c40722d1842')]:
   raw=self.read(a,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),digest);ins=list(self.audit.dis.disasm(raw,a));self.assertEqual(ins[-1].mnemonic,'ret');self.assertEqual(ins[-1].address+ins[-1].size,a+n)
  self.assertEqual(hashlib.sha256(self.read(0x4d141a,42)).hexdigest(),'ec5ae8343ce06af12470357092f1e7de2902c8286b23bacd799f89be6190405d')
  instructions={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x4d141a,42),0x4d141a)}
  self.assertEqual(instructions[0x4d1422],('mov','ecx, dword ptr [ecx + 0x9b0]'))
  self.assertEqual(instructions[0x4d143e],('lea','ecx, [eax + 0x58]'))
  self.assertEqual(struct.unpack('<I',self.read(0x5a95bc+0x18,4))[0],0x45b6c0)
  self.assertEqual(struct.unpack('<I',self.read(0x5a95bc+0x10,4))[0],0x45b590)
 def test_all32_breed_and_base_virtual_bindings(self):
  for slot,target in [(0x38,0x4a80a0),(0x8fc,0x57e3b0)]:
   for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',self.read(table+slot,4))[0],target)
   count=0
   for row,pe,original in self.audit.modules():
    self.assertEqual(hashlib.sha256(original).hexdigest(),row['sha256'])
    address=struct.unpack('<I',pe.get_data(row['vtableRva']+slot,4))[0]
    thunk=pe.get_data(address-0x10000000,6);self.assertEqual(thunk[:2],b'\xff\x25')
    imports={i.address:i.ordinal for e in pe.DIRECTORY_ENTRY_IMPORT for i in e.imports}
    self.assertEqual(self.audit.exports[imports[struct.unpack('<I',thunk[2:])[0]]][1],target);count+=1
   self.assertEqual(count,32)

if __name__=='__main__':unittest.main()
