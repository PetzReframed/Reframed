import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class HartMatingEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_show_getter_and_native_dependencies(self):
  for a,n,digest in [(0x4e8490,6,'671e65bdcd10caeaa8c9f4a412d66fffd608119595e2f8b216a757fb0d6669f4'),(0x4e8c00,493,'97b17b6904b4d944963211f82b893a48105b901a35574f374768f0ac052ded35')]:
   raw=self.read(a,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),digest);ins=list(self.audit.dis.disasm(raw,a));self.assertEqual(ins[-1].mnemonic,'ret');self.assertEqual(ins[-1].address+ins[-1].size,a+n)
  body=list(self.audit.dis.disasm(self.read(0x4e8c00,493),0x4e8c00))
  self.assertEqual([i.op_str for i in body if i.mnemonic=='call'],['0x4cdec0','0x435010','0x435010','0x434fe0','0x4351a0','0x4391e0','dword ptr [esi + 0x2c]','dword ptr [edx + 0x38]'])
  self.assertFalse(any('fs:'in i.op_str for i in body));self.assertEqual(self.read(0x64ad3c,6),b'HartA\0')
  self.assertEqual(struct.unpack('<I',self.read(0x5bb3d8+0x2c,4))[0],0x4a8040)
  self.assertEqual(struct.unpack('<I',self.read(0x5bb3d8+0x38,4))[0],0x4a80a0)
 def test_incoming_alias_and_postcopy_truncation_boundaries(self):
  c={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x4e8c00,493),0x4e8c00)}
  for a,w in {0x4e8c6e:('mov','eax, dword ptr [esp + 0x24]'),0x4e8c72:('mov','edx, dword ptr [ebx]'),0x4e8c74:('mov','ecx, dword ptr [eax + 4]'),0x4e8c77:('mov','eax, dword ptr [eax]'),0x4e8c85:('mov','edi, dword ptr [esp + 0x28]'),0x4e8cf9:('mov','dword ptr [esp + 0x24], esi'),0x4e8d29:('cmp','esi, 0x18'),0x4e8d48:('cmp','ecx, esi'),0x4e8d71:('cmp','ecx, 0xc')}.items():self.assertEqual(c[a],w)
  self.assertEqual(0x24-0x10,20);self.assertEqual(0x30-0x10+4,36)
if __name__=='__main__':unittest.main()
