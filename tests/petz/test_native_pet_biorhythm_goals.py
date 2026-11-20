import unittest,os,hashlib,struct
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original EXE and breed modules')
class BiorhythmGoalsEvidence(unittest.TestCase):
 def test_full_coordinator_helpers_and_all32_slots(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();audit=NativeBreedStartupValuesTests();e=audit.exe
  for a,n,d in[(0x5817b0,143,'335832661db4b6352e9af73519e9e19628356139dbfb2b278eaa8efd656a0285'),(0x51bfe0,93,'902cf67de1bb69be0bba60b974bd201e935a6969309c04eebd5b1099d6ecb589'),(0x51f860,2272,'7bca8182edf0044ab6304fd232478a07afa155818880e231228f4f31f9ffec39'),(0x4d32a0,8,'e12a96788dcdeae07a4fab5845ed2c86215687046f109c12980902985efb2a77'),(0x4d32b0,60,'c56a1a8dd76284be46bd3bdb5b0fa7f6d06ef90b269f0540d1bd4af6c34e48c3'),(0x4cfe90,7,'6118cbbb36e4355acfbf5a31186e9ab4c9caf410b98fa289be1c83d2ec9859d9')]:self.assertEqual(hashlib.sha256(e.get_data(a-0x400000,n)).hexdigest(),d)
  self.assertEqual(struct.unpack('<d',e.get_data(0x1b9db0,8))[0],1/86400);self.assertEqual(e.get_data(0x23b2b0,8),b'Nursery\0')
  for table,slot,target in[(0x5b5510,0x38,0x4a80a0),(0x5bf1ec,0x34,0x51bfe0)]:self.assertEqual(struct.unpack('<I',e.get_data(table+slot-0x400000,4))[0],target)
  for row,p,_ in audit.modules():
   imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
   for slot,target in[(0x984,0x5817b0),(0x2d8,0x51f860),(0x930,0x4cfe90)]:
    address=struct.unpack('<I',p.get_data(row['vtableRva']+slot,4))[0];code=p.get_data(address-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],target)
