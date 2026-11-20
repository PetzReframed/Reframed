import os,unittest,hashlib,struct
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original resources required')
class EmotionalGoalEvidence(unittest.TestCase):
 def test_complete_bodies_constructors_and_exception_owners(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();a=NativeBreedStartupValuesTests();e=a.exe
  read=lambda address,size:e.get_data(address-0x400000,size)
  for start,end,digest in [
   (0x53c930,0x53cbd9,'2edd81472ddaa87b2f2331e00fcb1b30048af1b7ab78b1ae0999b6ef931add03'),
   (0x57e440,0x57e4b5,'229e89a8ce0c7310ddaf66d061a782370bb449767ce7228ebfdd1ac2a47a6ede'),
   (0x4d2690,0x4d2752,'30e650caa3dcbc8412a3c104b538449f4d458c06d908d05a12ba0c04610587d1'),
   (0x51aaf0,0x51ab43,'bded42f3161ba6deb2d3e0258ad6e9059403424e89a2934fc268ade69cfaca6e'),
   (0x5a2320,0x5a2364,'da93888c960bf81910381a8d7a9317b8b5d9555ac9454f2235f5ac40fc26c017'),
   (0x4d3f80,0x4d3fea,'d44d3209d890e0295ca3ba913295f3e5ecaf7d63dab4831ebd9b878666dbd668'),
   (0x4ff830,0x4ff89d,'c811ef74f40c024a7bbeaaf176f90030e19f989bec23b94ed430acbce2e090b2')]:
   with self.subTest(start=hex(start)):self.assertEqual(hashlib.sha256(read(start,end-start)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<I',read(0x5be268+4,4))[0],0x53c930)
  self.assertEqual(struct.unpack('<18I',read(0x5e6db8,72)),(0x19930520,5,0x5e6dd8,0,0,0,0,0,0xffffffff,0x5a2320,0xffffffff,0x5a232b,0xffffffff,0x5a2336,2,0x5a2341,2,0x5a234c))
  for address,table,cleanup in [(0x5df018,0x5df038,0x59af80),(0x5e1300,0x5e1320,0x59cff0)]:
   self.assertEqual(struct.unpack('<10I',read(address,40)),(0x19930520,1,table,0,0,0,0,0,0xffffffff,cleanup))
  for row,p,_ in a.modules():
   imports={symbol.address:symbol.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for symbol in d.imports}
   for slot,target in [(0x26c,0x420b10),(0x7e4,0x57e440)]:
    address=struct.unpack('<I',p.get_data(row['vtableRva']+slot,4))[0];code=p.get_data(address-0x10000000,6)
    self.assertEqual(code[:2],b'\xff\x25',row['name']);self.assertEqual(a.exports[imports[struct.unpack('<I',code[2:])[0]]][1],target,row['name'])
