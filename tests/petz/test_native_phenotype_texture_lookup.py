import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class PhenotypeTextureLookupEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_pair_and_bindings(self):
  for a,n,digest,slot in [(0x488080,418,'f246cb472a55bbe114f90e2468acc485bd38fb4e9320a54408f88c9e5bae54d0',0x44),(0x488230,497,'fa18f7be495ee1600b388e29131cc8b8f66293fe2e8a2c3f6b1d1af2a8d76134',0x48)]:
   raw=self.read(a,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),digest);instructions=list(self.audit.dis.disasm(raw,a));self.assertEqual(instructions[-1].mnemonic,'ret');self.assertEqual(instructions[-1].address+instructions[-1].size,a+n);self.assertEqual(struct.unpack('<I',self.read(0x5aa99c+slot,4))[0],a);self.assertFalse(any('fs:'in i.op_str for i in instructions))
 def test_imports_error_format_and_owning_wrapper_calls(self):
  imports={i.address:i.name for e in self.pe.DIRECTORY_ENTRY_IMPORT for i in e.imports};self.assertEqual(imports[0x5a7324],b'sprintf');self.assertEqual(imports[0x5a7350],b'_stricmp');self.assertEqual(self.read(0x63b240,4),b'%ld\0')
  for a,n,expected,digest in [(0x48ae50,50,['0x42b4f0'],'53a09427a4fa068da58f1b8db403ef5313d4f2164a95c650c8d033b17f26e16e'),(0x42c6a0,70,['dword ptr [eax]','0x463fe0'],'bbfca09f8ff72dd40b6e9abbc02eab9d15acb462e75b3dde15501a0b9d9cec94')]:
   self.assertEqual(hashlib.sha256(self.read(a,n)).hexdigest(),digest);instructions=list(self.audit.dis.disasm(self.read(a,n),a));self.assertEqual([i.op_str for i in instructions if i.mnemonic=='call'],expected);self.assertEqual(instructions[-1].mnemonic,'ret');self.assertEqual(instructions[-1].address+instructions[-1].size,a+n)
if __name__=='__main__':unittest.main()
