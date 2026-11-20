import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class CasePositionEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests()
 def test_complete_body_and_all32_slots(self):
  read=lambda a,n:self.audit.exe.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x4b59e0,371)).hexdigest(),'000e43d6dda2445675caaba4ad5f8e915a63c99a79a2a4713f3aa25a04b932c3')
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',read(table+0x354,4))[0],0x4b59e0)
  count=0
  for row,pe,_ in self.audit.modules():
   imports={x.address:x.ordinal for lib in pe.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
   address=struct.unpack('<I',pe.get_data(row['vtableRva']+0x354,4))[0];thunk=pe.get_data(address-0x10000000,6)
   self.assertEqual(thunk[:2],b'\xff\x25');self.assertEqual(self.audit.exports[imports[struct.unpack('<I',thunk[2:])[0]]][1],0x4b59e0);count+=1
  self.assertEqual(count,32)
  self.assertEqual(read(0x4b5a53,8).hex(),'c7442448ffffffff')
  self.assertEqual(read(0x4b5ab7,3).hex(),'ff5034');self.assertEqual(read(0x4b5b09,3).hex(),'ff5234')
if __name__=='__main__':unittest.main()
