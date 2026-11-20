import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class OffspringAppearanceEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_body_selector_destructor_and_unwind(self):
  for a,n,h in [(0x4c7a30,618,'2a2e1f36735a47927b59e8f5e3e7df2a8cf31c8d4b48465a77fd5ba99d4d9463'),(0x48a510,160,'d833d134554df9d6520423d25bc3c58b0c9b3b2122812e11b5867ca2274bc56b')]:
   raw=self.read(a,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),h);ins=list(self.audit.dis.disasm(raw,a));self.assertEqual(ins[-1].mnemonic,'ret');self.assertEqual(ins[-1].address+ins[-1].size,a+n)
  h=struct.unpack('<8I',self.read(0x5de1a8,32));self.assertEqual(h[:2],(0x19930520,4));self.assertEqual(struct.unpack('<8I',self.read(h[2],32)),(0xffffffff,0x59a040,0,0x59a048,0xffffffff,0x59a056,0xffffffff,0x59a061));self.assertEqual(hashlib.sha256(self.read(0x59a040,44)).hexdigest(),'358e090c655e9dc7b23877259527b1aef683e25bbe3c56e585da4a45db4c7762')
 def test_delayed_arguments_double_genome_read_and_fallback(self):
  c={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x4c7a30,618),0x4c7a30)}
  for a,w in {0x4c7ab6:('call','dword ptr [0x5a73a8]'),0x4c7abc:('mov','esi, dword ptr [esp + 0x98]'),0x4c7ada:('mov','ecx, dword ptr [eax + 0x5bb90]'),0x4c7ae0:('mov','eax, dword ptr [eax + 0x5bb90]'),0x4c7b0b:('mov','ebp, dword ptr [esp + 0x9c]'),0x4c7b7a:('call','0x489f40'),0x4c7bce:('mov','ecx, dword ptr [esp + 0xa0]'),0x4c7c0c:('mov','eax, dword ptr [esp + 0x70]'),0x4c7c23:('mov','eax, dword ptr [esp + 0x70]')}.items():self.assertEqual(c[a],w)
