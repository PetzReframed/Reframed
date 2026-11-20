import hashlib,os,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class PhenotypeKittenEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_body_filename_and_vector_children(self):
  for a,n,digest in [(0x4770d0,411,'4e021f94b2e5f8cc7927b5313ca8626e32a662a98a07e7b1d74cd81915e3ce88'),(0x46deb0,174,'cb1e156ee7424b0bc2dd1978ed36dd35f5c62919e777789f6ff9ad235483fef1'),(0x477730,42,'1c768d09d4e75df17eec909995928e86ff3d20271a49c9ee2b0034d6a1547d08'),(0x477760,152,'cb441b1b3114ee4cc2b2076f5a8ae6c1bc1106f891fc24a6881144196a112e21')]:
   raw=self.read(a,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),digest);ins=list(self.audit.dis.disasm(raw,a));self.assertEqual(ins[-1].mnemonic,'ret');self.assertEqual(ins[-1].address+ins[-1].size,a+n)
 def test_native_argument_reload_and_wrapping_division(self):
  c={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x4770d0,411),0x4770d0)}
  for a,p in {0x4770d0:('sub','esp, 0x110'),0x477170:('mov','ebp, dword ptr [esp + 0x124]'),0x477181:('mov','ebx, dword ptr [esi + 0x8b8]'),0x477195:('call','0x46deb0'),0x4771e4:('call','0x470530'),0x4771ef:('call','0x428e40'),0x47722d:('imul','eax, dword ptr [ebp + 8]'),0x477253:('cdq',''),0x477257:('idiv','ecx')}.items():self.assertEqual(c[a],p)
