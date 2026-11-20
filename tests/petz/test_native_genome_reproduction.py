import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class GenomeReproductionEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_gamete_constructor_and_pointer_helpers(self):
  for a,n,h in [(0x4bd3e0,690,'85964dce1e897fc5d1a942384492e1dd6256c9ec30e94c1359c4645d7d250fbd'),(0x4bca20,473,'883ff1e8d76a09048b90bcbfc38035fbd2adf0f4ccab8bc542d994bab994e6d6'),(0x434070,140,'ff2b3e12d337517c00a7f10e8a3c13d899cc3b0f4b9c444ce251738be8f51a61'),(0x4efa00,86,'9ff2b825a8bbdc93eccca15c4832166a680fe9e3730a312a362feacb1429a75c'),(0x4bdcb0,49,'5245870f6d0c9b7046566cf766d7b7b007dcc6dd78bf749757870ab1caa5c3f7'),(0x482160,26,'de71b7856041bdaab81596c11532506815fc3000ea762bcafe04344dcfc18b36')]:
   raw=self.read(a,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),h);ins=list(self.audit.dis.disasm(raw,a));self.assertEqual(ins[-1].address+ins[-1].size,a+n);self.assertEqual(ins[-1].mnemonic,'ret')
 def test_constructor_unwind_owns_only_vectors_and_rng_argument_reuse(self):
  self.assertEqual(hashlib.sha256(self.read(0x599a30,19)).hexdigest(),'93ca2f1a832b4a0c0abbb46db2d5ff26940427c7cdd624b750d6447bf77eeb15')
  header=struct.unpack('<8I',self.read(0x5ddaa8,32));self.assertEqual(header[:2],(0x19930520,2));self.assertEqual(struct.unpack('<4I',self.read(header[2],16)),(0xffffffff,0x599a30,0,0x599a38))
  c={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x4bd3e0,690),0x4bd3e0)}
  for a,v in {0x4bd3f9:('call','dword ptr [0x5a73a8]'),0x4bd431:('call','0x490bc0'),0x4bd486:('mov','esi, dword ptr [esp + 0x38]'),0x4bd4e2:('mov','byte ptr [esp + 0x24], al'),0x4bd4fb:('mov','dword ptr [esp + 0x14], eax'),0x4bd5b8:('mov','byte ptr [esp + 0x24], al'),0x4bd64d:('mov','ecx, dword ptr [esi + 8]'),0x4bd652:('mov','eax, dword ptr [esi + 4]')}.items():self.assertEqual(c[a],v)
