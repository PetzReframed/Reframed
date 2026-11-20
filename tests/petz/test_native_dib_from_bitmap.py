import hashlib,os,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original source')
class NativeDibFromBitmapTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests()
 def test_full_body_imports_and_native_dword_depth_read(self):
  data=self.audit.exe.get_data(0x3d030,601)
  self.assertEqual(hashlib.sha256(data).hexdigest(),'cfac432a49512998ab126f5adfd7fe194ec13bf2bf33fdf62c47a894b8d9b2e7')
  ins=list(self.audit.dis.disasm(data,0x43d030));calls=[i.op_str for i in ins if i.mnemonic=='call']
  for address in [0x5a70c4,0x5a70b8,0x5a75f8,0x5a70c8,0x5a70cc,0x5a71b0,0x5a71b4,0x5a71ac,0x5a7128,0x5a71d0,0x5a7064,0x5a7600]:self.assertIn(f'dword ptr [{hex(address)}]',calls)
  self.assertEqual(self.audit.exe.get_data(0x3d06e,9).hex(),'8b6c24260faf6c2424')
  self.assertEqual(calls.count('dword ptr [0x5a7064]'),2)
if __name__=='__main__':unittest.main()
