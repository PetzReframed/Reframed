import os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class HartDispatchEvidence(unittest.TestCase):
 def test_exact_hart_shared_alpo_and_host_slots(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  for table,pairs in [(0x5bb3d8,[(0x10,0x4b2670),(0x68,0x420c90),(0x188,0x4e85b0),(0x190,0x4206d0),(0x1f4,0x4a6e00),(0x1fc,0x4a7e70),(0x200,0x4a7ef0)]),(0x5bb3a4,[(0x1c,0x519180),(0x28,0x4a7e00),(0x2c,0x4a7e00)])]:
   for slot,target in pairs:self.assertEqual(struct.unpack('<I',exe.get_data(table+slot-0x400000,4))[0],target)
  self.assertEqual(exe.get_data(0xe85b0,5),bytes.fromhex('66b8ce00c3'))
  u=lambda a:struct.unpack('<I',exe.get_data(a-0x400000,4))[0]
  locator=u(0x5bb3a0);self.assertEqual(u(locator+4),0x3430)
  hierarchy=u(locator+16);names=[]
  for i in range(u(hierarchy+8)):
   descriptor=u(u(hierarchy+12)+i*4);type_info=u(descriptor);names.append(exe.get_data(type_info+8-0x400000,80).split(b'\0',1)[0])
  self.assertIn(b'.?AVAlpoSprite@@',names);self.assertIn(b'.?AVHost@@',names);self.assertNotIn(b'.?AVArea@@',names)
