import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable and breeds required')
class MatePointEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_body_and_call_order(self):
  raw=self.read(0x57e050,160);self.assertEqual(hashlib.sha256(raw).hexdigest(),'4742d8cb6c228a4a63295723a0e9d7d3f69954dc2254ef2806dfe87e00c28e08');ins=list(self.audit.dis.disasm(raw,0x57e050));self.assertEqual(ins[-1].address+ins[-1].size,0x57e0f0)
  self.assertEqual([i.op_str for i in ins if i.mnemonic=='call'],['0x47c970','dword ptr [eax + 0xdc]','dword ptr [edx + 0x84]','dword ptr [eax + 0xbc]','dword ptr [edx + 0x8b8]','0x4826c0','0x4826c0','dword ptr [edi + 0xe8]','dword ptr [edi + 0xf8]','0x47c9a0']);self.assertFalse(any('fs:'in i.op_str for i in ins))
 def test_all32_and_base_8f4_bindings(self):
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',self.read(table+0x8f4,4))[0],0x57e050)
  count=0
  for row,pe,original in self.audit.modules():
   self.assertEqual(hashlib.sha256(original).hexdigest(),row['sha256']);address=struct.unpack('<I',pe.get_data(row['vtableRva']+0x8f4,4))[0];thunk=pe.get_data(address-0x10000000,6);self.assertEqual(thunk[:2],b'\xff\x25');imports={i.address:i.ordinal for e in pe.DIRECTORY_ENTRY_IMPORT for i in e.imports};self.assertEqual(self.audit.exports[imports[struct.unpack('<I',thunk[2:])[0]]][1],0x57e050);count+=1
  self.assertEqual(count,32)
if __name__=='__main__':unittest.main()
