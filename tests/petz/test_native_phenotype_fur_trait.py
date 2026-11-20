import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class FurTraitEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete57_byte_body_and_original_binding(self):
  raw=self.read(0x486d30,57);self.assertEqual(hashlib.sha256(raw).hexdigest(),'a55af17a14421ca1bea666dde37a629aec4f653aae58596b220eb2a97bbd2769');ins=list(self.audit.dis.disasm(raw,0x486d30));self.assertEqual(ins[-1].mnemonic,'ret');self.assertEqual(ins[-1].address+ins[-1].size,0x486d69);self.assertEqual(struct.unpack('<I',self.read(0x5aa99c+0x24,4))[0],0x486d30)
  c={i.address:(i.mnemonic,i.op_str)for i in ins}
  for a,p in {0x486d34:('mov','eax, dword ptr [ecx + 0x3214]'),0x486d3e:('mov','eax, dword ptr [eax + 0x94]'),0x486d48:('mov','eax, dword ptr [eax + ecx*4]'),0x486d4b:('sub','eax, 0xe'),0x486d58:('mov','esi, dword ptr [ecx + edx*4 + 0xf7d4]'),0x486d61:('setge','al'),0x486d64:('dec','eax')}.items():self.assertEqual(c[a],p)
  self.assertFalse(any(i.mnemonic=='call'for i in ins))
