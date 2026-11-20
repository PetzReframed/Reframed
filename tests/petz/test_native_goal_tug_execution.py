"""Verified original TugOnSprite goal and coordination helpers."""
import hashlib, os, struct, unittest
from tests.petz import test_native_breed_startup_values as evidence

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original evidence')
class NativeTugExecutionTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  evidence.NativeBreedStartupValuesTests.setUpClass()
  cls.audit=evidence.NativeBreedStartupValuesTests()
 def test_complete_bodies_and_root_slots(self):
  for address,length,digest in [(0x4f4290,26,'f2d4ac4999a8ee47309fa6dbfb07456c71696a762c2f1b0c56e071467da1b4e7'),(0x55a6f0,2183,'6a5d3a8362ff280bda6643edfbdefd9b0b70a3cbded2a2eba28d8005a48c1de8'),(0x55af78,121,'822c0f43f73c834ec4a28dc5d1322a34d329827af7ce615687e54baa00a547ac'),(0x53f1d0,301,'97c03a3bbae444d2446d789495fb8540f5e253f111b8e701d892dde204867dc1'),(0x551640,167,'7194b4e96d62a6618f705ef702cce4ac7829eb55929cf92cb067201d2fbd32c4'),(0x5516f0,116,'8dda33820da5d8a61df468d97ee43372dc7a3751bddf2dfdbe1f95ccec9134ef')]:
   self.assertEqual(hashlib.sha256(self.audit.exe.get_data(address-0x400000,length)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<I',self.audit.exe.get_data(0x1be49c,4))[0],0x53f1d0)
  self.assertEqual(struct.unpack('<I',self.audit.exe.get_data(0x1bea4c,4))[0],0x55a6f0)
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:
   for slot,address in [(0x690,0x4f4290),(0x760,0x5751e0),(0x920,0x57f9b0),(0x924,0x57f9f0),(0x804,0x551640),(0x808,0x5516f0)]:
    self.assertEqual(struct.unpack('<I',self.audit.exe.get_data(table+slot-0x400000,4))[0],address)
 def test_capture_selection_and_live_peer_table(self):
  instructions={i.address:(i.mnemonic,i.op_str) for i in self.audit.dis.disasm(self.audit.exe.get_data(0x13f1d0,301),0x53f1d0)}
  for address,expected in {0x53f1fc:('mov','ebp, dword ptr [edi + 0x24]'),0x53f216:('mov','eax, dword ptr [esp + 0x18]'),0x53f295:('cmp','edx, 0x32'),0x53f2ed:('call','dword ptr [edx + 0x804]')}.items():self.assertEqual(instructions[address],expected)
if __name__=='__main__':unittest.main()
