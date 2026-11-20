import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class CopyBallEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_body_and_bounded_owning_children(self):
  for a,n,d in [(0x486dd0,836,'944aeac2fb784468d367af63fa44d109ad82da9ded7dfde982789284fa7e91cb'),(0x48ad80,122,'c1486c708b52f46e46fb52d8b0c4d665346000eb363253d3f6af951745471a18'),(0x474d70,35,'900e5b4a10f23ff66cbee51c44006d23a57a4118863297717555a5230578714f'),(0x46b890,163,'8bf2f0967e63f2962c743b71336e4cca87cb60b323e43ece564e33ab57a7bc87'),(0x46c880,93,'3b68a6bab30327accf8adeb6f0558ce0063bacc5ecbeb8a269907a21fcc5a2db'),(0x46dc10,28,'03fe52482d69d24dc2722331ef211f245bd45c8e4d49b079ad24d7274ac661b9')]:
   raw=self.read(a,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),d);ins=list(self.audit.dis.disasm(raw,a));self.assertEqual(ins[-1].mnemonic,'ret');self.assertEqual(ins[-1].address+ins[-1].size,a+n)
 def test_original_binding_and_exact_single_texture_unwind(self):
  self.assertEqual(struct.unpack('<I',self.read(0x5aa99c+0x28,4))[0],0x486dd0);self.assertEqual(struct.unpack('<8I',self.read(0x5da9e0,32))[:3],(0x19930520,1,0x5daa00));self.assertEqual(struct.unpack('<iI',self.read(0x5daa00,8)),(-1,0x596f90));self.assertEqual(hashlib.sha256(self.read(0x596f90,18)).hexdigest(),'1699054a72968e05ab79c2af951554d48720f9602cfa0b0b9f2e4071867092ce')
  c={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x486dd0,836),0x486dd0)}
  for a,p in {0x486e05:('mov','dword ptr [esp + 0x40], esi'),0x486ef0:('mov','dword ptr [esp + 0x3c], eax'),0x486f39:('mov','dword ptr [ecx + 4], eax'),0x486f4a:('call','0x474d70'),0x48701e:('mov','ecx, dword ptr [esp + 0x3c]'),0x487074:('mov','dword ptr [esp + 0x40], 0'),0x48707c:('call','dword ptr [edx + 0x4c]'),0x48708c:('mov','dword ptr [esp + 0x34], 0xffffffff'),0x487097:('call','0x463fe0'),0x4870fa:('call','0x46b890')}.items():self.assertEqual(c[a],p)
