import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class LnzMateEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_coordinator_sex_destructor_and_vector_children(self):
  for a,n,d in [(0x489f40,881,'ba44b9d11da7ad1746d1a6b5aa2e61234c27a6bdf993b0facb97db42f6f9c101'),(0x48a5b0,241,'d68902f03b6799c79a89666c658603a08e000dd7fa040bc3054c7eb39cc2dad4'),(0x48ad00,30,'091ed9c8065fd0edceed3f65b440a4b468dfbc90429259642f4c276ffe9f07f2'),(0x48abe0,43,'a822cc672b6bfdd1c93b23074a8dc88f9b73749a0d31e950f11b9717675ba316')]:
   raw=self.read(a,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),d);ins=list(self.audit.dis.disasm(raw,a));self.assertEqual(ins[-1].mnemonic,'ret');self.assertEqual(ins[-1].address+ins[-1].size,a+n)
 def test_all22_eh_states_and_full_handler_bytes(self):
  header=struct.unpack('<8I',self.read(0x5daa48,32));self.assertEqual(header[:3],(0x19930520,22,0x5daa68));parents=[-1,0,-1,2,3,4,5,2,2,8,9,10,2,12,13,14,2,2,17,18,19,-1];handlers=[0x596ff0,0x596ffb,0x597009,0x597014,0x59701f,0x59702a,0x597035,0x59703d,0x597048,0x597053,0x59705e,0x597069,0x597071,0x59707c,0x597087,0x597092,0x59709a,0x5970a5,0x5970b0,0x5970bb,0x5970c6,0x5970ce]
  self.assertEqual([struct.unpack('<iI',self.read(header[2]+i*8,8))for i in range(22)],list(zip(parents,handlers)));self.assertEqual(hashlib.sha256(self.read(0x596ff0,243)).hexdigest(),'949523c66634665b12434db6125a2525385c615d0d8ccaf75f0154638a9d2697')
  c={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x489f40,881),0x489f40)}
  for a,p in {0x489f4e:('mov','eax, 0x1ed08'),0x489fd4:('call','0x4770d0'),0x48a07b:('call','dword ptr [0x5aa9a4]'),0x48a1b3:('call','dword ptr [0x5aa9a4]'),0x48a271:('mov','eax, dword ptr [esp + 0x78]'),0x48a288:('mov','dword ptr [esp + 0x6c], 0x5a76ac')}.items():self.assertEqual(c[a],p)
 def test_sex_destructor_own_five_state_unwind(self):
  header=struct.unpack('<8I',self.read(0x5dabd0,32));self.assertEqual(header[:2],(0x19930520,5));self.assertEqual([struct.unpack('<iI',self.read(header[2]+i*8,8))for i in range(5)],[(-1,0x597180),(0,0x597188),(1,0x597196),(2,0x5971a4),(1,0x5971b2)])
