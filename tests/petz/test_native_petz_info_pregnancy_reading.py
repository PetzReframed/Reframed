import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class PregnancyReadEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete322byte_branch_and_publication_order(self):
  raw=self.read(0x4db94c,322);self.assertEqual(hashlib.sha256(raw).hexdigest(),'9b763054512692c738be51c86d02835c7844f1618350fb9e6db63b7579129ace');code={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(raw,0x4db94c)}
  for address,value in [(0x4db9b2,('call','0x4bc580')),(0x4db9c6,('mov','dword ptr [ebp + 0x5bb90], eax')),(0x4db9cc,('call','0x4bcfd0')),(0x4dba02,('call','0x4c7100')),(0x4dba1a,('mov','dword ptr [edx], eax')),(0x4dba1c,('call','0x4c7320')),(0x4dba25,('mov','eax, dword ptr [esi]')),(0x4dba2d,('mov','dword ptr [esp + 0x18], ecx')),(0x4dba4f,('call','0x4eed80')),(0x4dba63,('mov','dword ptr [ebp + 0x5bb94], eax')),(0x4dba69,('call','0x4ef490'))]:self.assertEqual(code[address],value)
 def test_native_constructor_only_unwind_states2_3_4(self):
  header=struct.unpack('<7I',self.read(0x5df738,28));self.assertEqual(header,(0x19930520,16,0x5df758,0,0,0,0))
  for stage,address in [(2,0x59b716),(3,0x59b721),(4,0x59b72c)]:
   self.assertEqual(struct.unpack('<iI',self.read(0x5df758+stage*8,8)),(-1,address));ins=[(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(address,11),address)];self.assertEqual(ins,[('mov','eax, dword ptr [ebp - 0x38]'),('push','eax'),('call','0x463fe0'),('pop','ecx'),('ret','')])
 def test_original_teardown_leak_clears_guard_then_reads_wrong_sex_bytes(self):
  self.assertEqual(hashlib.sha256(self.read(0x4d7d40,701)).hexdigest(),'3b8524986e9d95268a1849bfda0c7b2e528c46410e0954082cd8fd06b17796af')
  self.assertEqual(hashlib.sha256(self.read(0x4d7deb,23)).hexdigest(),'7da9aa00bdc1c2be0fd5ac68627b416971934d6e0437a2e7a2c0dd7ac17c3ad3');self.assertEqual(hashlib.sha256(self.read(0x4d7eb3,53)).hexdigest(),'aeef493bf894e9e7b81623ec4a995371ede0bad72b639f2768f88a605a8684d1')
  code={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x4d7d40,701),0x4d7d40)};self.assertEqual(code[0x4d7dfc],('mov','dword ptr [esi + 0x5bb90], edi'));self.assertEqual(code[0x4d7eb3],('mov','eax, dword ptr [esi + 0x5bb90]'));self.assertEqual(code[0x4d7ebd],('mov','eax, dword ptr [esi + 0x5bbb0]'))
  for slot in ['0x5bba0','0x5bba4','0x5bba8','0x5bbac']:self.assertFalse(any(slot in operand for _,operand in code.values()))
