import os,hashlib,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class SleepOnSpriteEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_body_and_phase_tables(self):
  for a,n,digest in [(0x567cb0,1030,'ce4d6394c858fcda30c1d66d6e9f8e86cc31ff999c4a7e34a8debe0b2f29eb5f'),(0x5680b8,52,'08d77c0b50c7d52620427a5e89f54007537223dd92235c5b2701c46320895470'),(0x5680ec,27,'7a8786ffd4fd4e883f51e552517775ebb06beaa890026ae3f2310f6b7b5f74c5')]:self.assertEqual(hashlib.sha256(self.read(a,n)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<I',self.read(0x5bef48+4,4))[0],0x567cb0)
  table=struct.unpack('<13I',self.read(0x5680b8,52));mapping=self.read(0x5680ec,27)
  self.assertEqual([table[mapping[i]] for i in [0,2,4,8,11,12,13,14,16,17,20,24,26]],[0x567d47,0x567d66,0x567d9c,0x567dd6,0x567e82,0x567e97,0x567f30,0x567efa,0x567f18,0x567f30,0x567f5b,0x567f9b,0x568059])
  ins=list(self.audit.dis.disasm(self.read(0x567cb0,1030),0x567cb0));self.assertEqual(ins[-1].address+ins[-1].size,0x5680b6);self.assertEqual(ins[-1].mnemonic,'ret');c={i.address:(i.mnemonic,i.op_str)for i in ins}
  for a,w in {0x567ce2:('mov','dword ptr [esp + 0x14], ecx'),0x567db7:('mov','eax, dword ptr [esi]'),0x567dbf:('mov','byte ptr [esi + 0x3d70], dl'),0x567e26:('mov','edx, dword ptr [esi]'),0x567e2a:('mov','dword ptr [esi + 0x3b8c], eax'),0x567f66:('mov','edx, dword ptr [esi]'),0x567f68:('mov','edi, dword ptr [eax + 0x14]'),0x567f25:('mov','ecx, dword ptr [edi + 0x28]')}.items():self.assertEqual(c[a],w)
