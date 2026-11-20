import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class CatFightInitiatorEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_bodies_descriptor_and_captures(self):
  for a,n,h in [(0x4f97c0,964,'1ac53d97f84819c49424cfde17959e3432f5bac88f1191f5f76b3819c0472a43'),(0x4fa430,99,'be6bbc202dfb9e4a181e7c1758a2ead1ce8d729118693655400d8fb1a07baae1'),(0x4fa4a0,49,'cad75d2235f653e5f10c80a973acb18d1c52e31b0464115c3dfa091c9b7bcabb'),(0x4fa4e0,74,'a9e6758bad30bad3875a49542174c0f54dcc76218c9e5a4c368c39dea32e80cc')]:
   raw=self.read(a,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),h);ins=list(self.audit.dis.disasm(raw,a));self.assertEqual(ins[-1].mnemonic,'ret');self.assertEqual(ins[-1].address+ins[-1].size,a+n)
  self.assertEqual(struct.unpack('<I',self.read(0x5bde50,4))[0],0x4f97c0)
  c={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x4f97c0,964),0x4f97c0)}
  for a,w in {0x4f97c0:('sub','esp, 0x30'),0x4f983d:('mov','dword ptr [esp + 0x54], edx'),0x4f999f:('mov','edi, dword ptr [0x5a73a8]'),0x4f9a53:('call','edi'),0x4f9b64:('lea','eax, [esp + 0x40]')}.items():self.assertEqual(c[a],w)
 def test_all32_breed_and_root_helper_bindings(self):
  expected={0x4c0:0x4fa430,0x4c4:0x4fa4e0,0x4c8:0x4fa4a0}
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:
   for slot,target in expected.items():self.assertEqual(struct.unpack('<I',self.read(table+slot,4))[0],target)
  count=0
  for row,pe,_ in self.audit.modules():
   imports={s.address:s.ordinal for d in pe.DIRECTORY_ENTRY_IMPORT for s in d.imports}
   for slot,want in expected.items():
    target=struct.unpack('<I',pe.get_data(row['vtableRva']+slot,4))[0];code=pe.get_data(target-pe.OPTIONAL_HEADER.ImageBase,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(self.audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],want)
   count+=1
  self.assertEqual(count,32)
