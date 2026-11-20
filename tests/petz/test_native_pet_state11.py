"""Original State11 execution, dispatch and captured evaluation order."""
import os,hashlib,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for source evidence')
class NativeState11Tests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests()
 def test_complete_body_and_table(self):
  code=self.audit.exe.get_data(0x10a6e0,1575)
  self.assertEqual(hashlib.sha256(code).hexdigest(),'42aacc55daa59882972e78f0a550e9c2929bccac31a8e6e5a00064f30f75a4b0')
  self.assertEqual(struct.unpack('<I',self.audit.exe.get_data(0x1be18c,4))[0],0x50a6e0)
 def test_padding_rng_reference_and_goal_call_order(self):
  code=self.audit.exe.get_data(0x10a6e0,1575);ins={i.address:(i.mnemonic,i.op_str) for i in self.audit.dis.disasm(code,0x50a6e0)}
  for address,expected in {0x50a6f5:('sub','esp, 0x178'),0x50a732:('sete','byte ptr [esp + 0x20]'),0x50a872:('call','dword ptr [eax + 0x420]'),0x50a878:('and','eax, 0xff'),0x50a931:('call','0x480330'),0x50a9c5:('call','0x51a460'),0x50aa3e:('mov','eax, dword ptr [esp + 0x20]'),0x50ab0e:('mov','edi, dword ptr [0x5a73a8]'),0x50ac7a:('call','dword ptr [edi + 0x8b8]'),0x50acd6:('mov','ecx, dword ptr [esp + 0x20]')}.items():self.assertEqual(ins[address],expected)
if __name__=='__main__':unittest.main()
