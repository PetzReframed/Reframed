import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class ViewportReturnEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_body_captures_and_diagnostic(self):
  raw=self.read(0x528820,318);self.assertEqual(hashlib.sha256(raw).hexdigest(),'d25da0a26f179db03943b0b53d317948d8eb53bb156ddaf83e3a6e8fb45ce8fd');ins=list(self.audit.dis.disasm(raw,0x528820));self.assertEqual(ins[-1].address+ins[-1].size,0x52895e);self.assertEqual(ins[-1].mnemonic,'ret');self.assertEqual(self.read(0x4098f0,1),b'\xc3');c={i.address:(i.mnemonic,i.op_str)for i in ins}
  for a,w in {0x528820:('sub','esp, 0x20'),0x528839:('call','0x4783f0'),0x528847:('call','0x4783f0'),0x528855:('call','0x4783f0'),0x528863:('call','0x4783f0'),0x5288c1:('call','dword ptr [edx + 0x47c]'),0x5288e6:('call','dword ptr [eax + 0x318]'),0x5288f4:('mov','dword ptr [eax], ecx'),0x5288fa:('mov','edx, dword ptr [edx + 4]')}.items():self.assertEqual(c[a],w)
 def test_all32_breed_and_root_bindings(self):
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',self.read(table+0x544,4))[0],0x528820)
  count=0
  for row,pe,_ in self.audit.modules():
   imports={s.address:s.ordinal for d in pe.DIRECTORY_ENTRY_IMPORT for s in d.imports};target=struct.unpack('<I',pe.get_data(row['vtableRva']+0x544,4))[0];code=pe.get_data(target-pe.OPTIONAL_HEADER.ImageBase,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(self.audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],0x528820);count+=1
  self.assertEqual(count,32)
