import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class ClothingAdjustmentEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_both_bodies(self):
  for a,n,d in [(0x487cd0,82,'351c03272ae4399d73467f6eedb4645ea90ca01dcaa41af011addfdd75b1845b'),(0x487d50,214,'8d578f0505341e82c86642eddf39da6ab16dd56699083e36437289bd1ccf0c11')]:
   raw=self.read(a,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),d);ins=list(self.audit.dis.disasm(raw,a));self.assertEqual(ins[-1].mnemonic,'ret');self.assertEqual(ins[-1].address+ins[-1].size,a+n)
 def test_complete_category_table_and_capture_publication_copy_order(self):
  table=self.read(0x487d24,37);self.assertEqual(hashlib.sha256(table).hexdigest(),'7d07653e10e74919547a2dd58e5124db44c9ddbf46f0b11d6996ed286076fdbc');self.assertEqual(struct.unpack('<5I',table[:20]),(0x487ceb,0x487cf6,0x487d01,0x487d0c,0x487d17));self.assertEqual(list(table[20:]),[0,0,1,1,1,1,2,3,3,3,3,3,4,4,4,4,0]);c={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x487d50,214),0x487d50)}
  for a,p in {0x487d53:('and','esp, 0xfffffff8'),0x487d63:('mov','dword ptr [esp + 0x14], edi'),0x487d75:('mov','eax, dword ptr [ebp + 8]'),0x487d83:('mov','eax, dword ptr [ebp + 0xc]'),0x487db8:('mov','byte ptr [ecx - 0xc], bl'),0x487dd7:('mov','dword ptr [edi + 0x3210], eax'),0x487ddd:('mov','edx, dword ptr [ebp + 8]'),0x487de0:('mov','edi, dword ptr [edi + 0x3210]'),0x487de6:('mov','eax, dword ptr [esp + 0x10]'),0x487df4:('mov','ecx, 6'),0x487df9:('rep movsd','dword ptr es:[edi], dword ptr [esi]'),0x487dfb:('mov','edi, dword ptr [esp + 0x14]')}.items():self.assertEqual(c[a],p)

 def test_original_xsex_virtual_bindings(self):
  self.assertEqual(struct.unpack('<I',self.read(0x5aa99c+0x58,4))[0],0x487cd0)
  self.assertEqual(struct.unpack('<I',self.read(0x5aa99c+0x64,4))[0],0x487d50)
