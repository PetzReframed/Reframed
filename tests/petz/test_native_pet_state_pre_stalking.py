import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class PreStalkingEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_executor_and_descriptor(self):
  raw=self.read(0x4f6650,381);self.assertEqual(hashlib.sha256(raw).hexdigest(),'8940728bb7954c051346909a116af1ef46c48e00d7d71cedba11d19e04cfacff')
  ins=list(self.audit.dis.disasm(raw,0x4f6650));self.assertEqual((ins[-1].mnemonic,ins[-1].op_str,ins[-1].address+ins[-1].size),('ret','0xc',0x4f67cd))
  self.assertIn(0x4f6650,struct.unpack('<4I',self.read(0x5bdd50,16)))
 def test_argument_aliases_threshold_and_completion(self):
  c={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x4f6650,381),0x4f6650)}
  for a,p in {0x4f66be:('lea','eax, [esp + 0x18]'),0x4f6719:('mov','dword ptr [esp + 0x1c], edx'),0x4f679d:('lea','edx, [ecx + ecx*2]'),0x4f67a2:('jge','0x4f67b2'),0x4f67b2:('test','byte ptr [esp + 0x18], 1'),0x4f67c3:('call','dword ptr [edx + 0x5c]')}.items():self.assertEqual(c[a],p)
