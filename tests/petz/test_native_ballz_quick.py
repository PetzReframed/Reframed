import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class BallzQuickEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_constructor_and_frame_base(self):
  for a,n,d in [(0x4535a0,343,'eadfa54e9fb849296d216ea36efb0f2322902d19f942769341d1f772b8431a46'),(0x452af0,224,'a1d41583e49a44d13efb0d1d4f63d6341aca808372bf5319e3a46d3bd87bd1a9')]:
   raw=self.read(a,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),d);ins=list(self.audit.dis.disasm(raw,a));self.assertEqual(ins[-1].mnemonic,'ret');self.assertEqual(ins[-1].address+ins[-1].size,a+n)
 def test_header_sizes_and_full_constructor_unwind(self):
  c={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x4535a0,343),0x4535a0)}
  for a,p in {0x4535c9:('call','0x452af0'),0x453603:('mov','eax, dword ptr [ebx + 0xc]'),0x453623:('mov','dword ptr [esp + 0x1c], ebp'),0x453668:('call','0x4519b0'),0x4536ae:('movsx','esi, word ptr [eax]'),0x4536b3:('mov','esi, dword ptr [ebx + 0x150]'),0x4536d1:('mov','dword ptr [ebx + 0x180], 0x663150'),0x4536db:('call','0x450bb0')}.items():self.assertEqual(c[a],p)
  header=struct.unpack('<8I',self.read(0x5d9940,32));self.assertEqual(header[:2],(0x19930520,1));self.assertEqual(struct.unpack('<2I',self.read(header[2],8)),(0xffffffff,0x595df0));handler=list(self.audit.dis.disasm(self.read(0x595df0,8),0x595df0));self.assertEqual((handler[-1].mnemonic,handler[-1].op_str),('jmp','0x452e00'))

 def test_complete_quick_exception_destructor_and_six_stage_map(self):
  self.assertEqual(hashlib.sha256(self.read(0x453740,434)).hexdigest(),'9a05c7b08f6734e0c7581dedd956e4e9a502743cc40d513547fc5fdc85a24c8c')
  self.assertEqual(hashlib.sha256(self.read(0x595e10,103)).hexdigest(),'dd6e880b9ed071937e976d6ed0f9170f4392876a0f46cd2ebbf69335a3be60da')
  header=struct.unpack('<8I',self.read(0x5d9968,32));self.assertEqual(header[:2],(0x19930520,6));self.assertEqual([struct.unpack('<iI',self.read(header[2]+i*8,8))for i in range(6)],[(-1,0x595e10),(0,0x595e18),(0,0x595e41),(-1,0x595e49),(3,0x595e51),(4,0x595e5f)])
  c={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x453740,434),0x453740)}
  for a,v in {0x453879:('mov','eax, dword ptr [edi + 0x148]'),0x45387f:('mov','ecx, dword ptr [edi + 0x144]'),0x453894:('call','0x519180'),0x4538c8:('mov','eax, dword ptr [edi + 4]'),0x4538d0:('mov','dword ptr [edi], 0x5a76ac'),0x4538da:('call','0x4032e0')}.items():self.assertEqual(c[a],v)

 def test_lnz_reference_unlink_and_empty_release_bindings(self):
  self.assertEqual(struct.unpack('<4I',self.read(0x5aa4ac,16)),(0x406470,0x403300,0x474d20,0x4098f0))
  self.assertEqual(hashlib.sha256(self.read(0x5aa4ac,16)).hexdigest(),'c88d87c257e43a69ad701eb9e72bc9832d28f918a9706aedd34ff1297b5d0bc5')
  self.assertEqual(self.read(0x4098f0,1),b'\xc3')
