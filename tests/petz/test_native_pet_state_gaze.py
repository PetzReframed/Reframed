"""Original gaze wrapper, shelf predicate and every shipped breed slot."""
import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativePetStateGazeTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests()
 def test_gaze_and_shelf_bodies(self):
  for a,b,digest in [(0x481a40,0x481b81,'340b9695159b349dc9bf6c318f003a34b7e6d16f95e7fe3f184f579970967f96'),(0x4b5910,0x4b59d9,'d2f69edd666cedf0144906daf2c92dcdcdb760e3382a17e4ca63df92deafac8a'),(0x4b57e0,0x4b58a6,'88128b5346fa3ffacfc7ad06affc5066194e064e9090e7aa521c72daab6e05e9')]:
   self.assertEqual(hashlib.sha256(self.audit.exe.get_data(a-0x400000,b-a)).hexdigest(),digest)
 def test_all32_breed_and_three_root_slots(self):
  slots={0x1c:0x4b2670,0xdc:0x481a40,0xc4:0x480cb0,0xc8:0x480ba0,0x348:0x4b57e0,0x350:0x4b5910}
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:
   for slot,target in slots.items():self.assertEqual(struct.unpack('<I',self.audit.exe.get_data(table+slot-0x400000,4))[0],target)
  count=0
  for row,pe,_ in self.audit.modules():
   imports={x.address:x.ordinal for lib in pe.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
   for slot,target in slots.items():
    address=struct.unpack('<I',pe.get_data(row['vtableRva']+slot,4))[0];thunk=pe.get_data(address-0x10000000,6)
    self.assertEqual(thunk[:2],b'\xff\x25')
    self.assertEqual(self.audit.exports[imports[struct.unpack('<I',thunk[2:])[0]]][1],target)
   count+=1
  self.assertEqual(count,32)
if __name__=='__main__':unittest.main()
