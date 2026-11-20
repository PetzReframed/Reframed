import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class PhenotypeBaseOffsetEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_ten_bodies(self):
  for a,n,h in [(0x487930,388,'93689b7a855a432cade54c1e3eabd2691542073f361bb465c0d4c16ec1fa7a0e'),(0x4899a0,27,'81f8a9fcf80efa49f7fad2edeb1d1ff70c0dd50aa8a63298267b4bae7aaa34d7'),(0x46e6d0,68,'c07a577a8931259a029f51a085d6910fd856cc4e025bd22901717907ff355d17'),(0x46de00,129,'4a79d11085c97519c7fbacfc0a3dfb705821f796494ed775c395aa77188ac5d0'),(0x48b390,198,'48a70d563abfa038cc3115a0adcdf15af6b2e1347985ced3052848d7c55743eb'),(0x487ac0,85,'6e55e809c331c79fa1646b5bccc0b120de5773472b7e7564df90ba2a9f56620e'),(0x487b20,23,'464376b03c0c2bfab6103aa56671a90ae2fe6de91e330d44e51d6a87db384299'),(0x489840,340,'cec391cff45659c5f30d3f9445a79fb0a882579c5714076585c5f84e59dc3c7f'),(0x472950,23,'3e06368a6b495fcb96be1c3ea1cbd7c7b8a3bd68d8d6fde8ac82575c492391ef'),(0x46e820,79,'fdb1f257fe67b06d8d39465917dab8a91d838f7a3a6f8238be8a158de3388627')]:
   raw=self.read(a,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),h);ins=list(self.audit.dis.disasm(raw,a));self.assertEqual(ins[-1].mnemonic,'ret');self.assertEqual(ins[-1].address+ins[-1].size,a+n)
 def test_virtual_bindings_and_seven_trait_cases(self):
  for slot,address in [(4,0x46de00),(0x14,0x4899a0),(0x38,0x487930),(0x3c,0x487ac0),(0x40,0x487b20),(0x98,0x489840)]:self.assertEqual(struct.unpack('<I',self.read(0x5aa99c+slot,4))[0],address)
  self.assertEqual(struct.unpack('<I',self.read(0x5aa4a0+4,4))[0],0x46de00)
  self.assertEqual(struct.unpack('<7I',self.read(0x48b458,28)),(0x48b3a9,0x48b3c0,0x48b3e7,0x48b3f6,0x48b417,0x48b438,0x48b447))
 def test_clean_order_and_base_native_append_prefix(self):
  calls=[i.op_str for i in self.audit.dis.disasm(self.read(0x4899a0,27),0x4899a0)if i.mnemonic=='call'];self.assertEqual(calls,['dword ptr [eax + 0x98]','0x472950','0x46e820'])
  instructions={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x487930,388),0x487930)}
  for address,expected in {0x487a37:('mov','dword ptr [esi + 0x12904], edx'),0x487a49:('mov','dword ptr [edx + 0xc], edi'),0x487a4c:('mov','dword ptr [edx + 8], edi'),0x487a4f:('mov','dword ptr [edx + 4], edi'),0x487a52:('mov','dword ptr [edx + 0x10], eax'),0x487a98:('mov','eax, dword ptr [ebp + 8]')}.items():self.assertEqual(instructions[address],expected)
if __name__=='__main__':unittest.main()
