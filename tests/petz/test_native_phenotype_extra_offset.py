import hashlib,os,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class ExtraOffsetEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_body_and_direct_children(self):
  for a,n,d in [(0x4873c0,1167,'517f22c06f02629b8eb7c5fc34ba4d21e0e743997930fbe52dac7114671c7ce7'),(0x453900,32,'9d96acab921738aeb1505f49f8092d2eda52b6577041eca80ba73ae014e2f85f'),(0x48ad20,34,'74f9d2c174a2254c53b592c12c47fe612c1d7f3886091ef276b7a1a85c8f054c'),(0x48ad50,36,'816081763512b30d3e5d9603a313a0d93f423355563101607b62fc071bb55e6f'),(0x48b480,57,'61135ab9198ee4618d21a881e05ddbfe6f7aacc63acb50969163f3fe134cbbb0')]:
   raw=self.read(a,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),d);ins=list(self.audit.dis.disasm(raw,a));self.assertEqual(ins[-1].mnemonic,'ret');self.assertEqual(ins[-1].address+ins[-1].size,a+n)
 def test_pushed_stack_aliases_live_release_and_publication_order(self):
  c={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x4873c0,1167),0x4873c0)}
  for a,p in {0x487470:('mov','dword ptr [esp + 0x50], 0xffffffff'),0x4875ad:('push','esi'),0x4875c2:('mov','word ptr [esp + 0x14], bp'),0x4875df:('mov','dword ptr [esp + 0x48], ebp'),0x4875f9:('mov','edx, dword ptr [esp + 0x54]'),0x487637:('call','0x48ad20'),0x487642:('call','0x48ad50'),0x48765c:('mov','eax, dword ptr [ebx + 0x1e3d4]'),0x48767a:('call','0x452580'),0x487748:('mov','dword ptr [ebx + 0x12904], edx'),0x48776f:('mov','dword ptr [edx + 0x10], eax'),0x487775:('mov','dword ptr [ebx + eax*4 + 0x12918], esi')}.items():self.assertEqual(c[a],p)
  self.assertNotIn('0x594300',[p[1]for p in c.values()if p[0]=='call'])
