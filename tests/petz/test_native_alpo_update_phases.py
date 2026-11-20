import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original executable')
class NativeAlpoInputTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests()
 def test_full_body_and_speed_constants(self):
  data=self.audit.exe.get_data(0xa7070,0x48e)
  self.assertEqual(hashlib.sha256(data).hexdigest(),'a1f6cd9f6a386d0065fd6875a94d1f1b293d03441cc4fbb9199e593ac7536c25')
  for address,value in [(0x5b54a0,0.5),(0x5b5498,200.),(0x5b5490,30.)]:
   self.assertEqual(struct.unpack('<d',self.audit.exe.get_data(address-0x400000,8))[0],value)
  self.assertEqual(data[-1],0xc3)
 def test_child_walk_and_both_reference_assignments(self):
  calls=[int(i.op_str,16) for i in self.audit.dis.disasm(self.audit.exe.get_data(0xa7070,0x48e),0x4a7070) if i.mnemonic=='call' and i.op_str.startswith('0x')]
  self.assertEqual(calls[:5],[0x463ff0,0x4c0b50,0x481e80,0x481e80,0x4032e0])
  self.assertEqual(self.audit.exe.get_data(0xba5a0,6).hex(),'a138a36600c3')
if __name__=='__main__':unittest.main()
