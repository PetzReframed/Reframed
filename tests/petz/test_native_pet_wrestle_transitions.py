import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class WrestleTransitionsEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_bodies_descriptors_and_scratch(self):
  for a,n,h in [(0x582760,659,'2bf0b5492c77ea8d6fb99202938c18fca8c41010959eb9eff117d19e45c0bc1b'),(0x52f230,684,'d29993cc11b3f0f49518faae2a01d280837ed247ac63ab188c6a453226d10db7'),(0x582c00,69,'25aaba1a54527059a3dc28541a899fbad2f12e9885c64fc240c6b43489bbd707')]:
   raw=self.read(a,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),h);ins=list(self.audit.dis.disasm(raw,a));self.assertEqual(ins[-1].mnemonic,'ret');self.assertEqual(ins[-1].address+ins[-1].size,a+n)
  for table,body in [(0x5bf854,0x582760),(0x5bf40c,0x52f230)]:self.assertEqual(struct.unpack('<I',self.read(table+4,4))[0],body)
  c={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x52f230,684),0x52f230)}
  for a,w in {0x52f230:('sub','esp, 0x10'),0x52f2e5:('mov','ebx, dword ptr [edi]'),0x52f2f7:('call','dword ptr [ebx + 0xf8]'),0x52f31f:('call','dword ptr [edi + 0x90]'),0x52f356:('call','0x469b80'),0x52f39a:('call','dword ptr [edx + 0x4a0]'),0x52f3f0:('call','dword ptr [edx + 0x3d8]'),0x52f479:('call','dword ptr [ebp + 0x394]')}.items():self.assertEqual(c[a],w)
 def test634_all32_breed_roots(self):
  self.assertEqual(self.read(0x4098f0,1),b'\xc3')
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',self.read(table+0x634,4))[0],0x582c00)
  count=0
  for row,pe,_ in self.audit.modules():
   imports={s.address:s.ordinal for d in pe.DIRECTORY_ENTRY_IMPORT for s in d.imports};target=struct.unpack('<I',pe.get_data(row['vtableRva']+0x634,4))[0];code=pe.get_data(target-pe.OPTIONAL_HEADER.ImageBase,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(self.audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],0x582c00);count+=1
  self.assertEqual(count,32)
