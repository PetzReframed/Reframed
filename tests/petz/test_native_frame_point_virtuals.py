"""Frame midpoint/comparison/gaze virtual dispatch in original executable/breeds."""
import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeFramePointVirtualTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests()
 def test_complete_midpoint_and_compare_bodies(self):
  for a,b,digest in [(0x48d490,0x48d4c8,'5657505f02eaeab2d8653466acc035281552b18f6ac965928ee66a7ddcd52db4'),(0x420c30,0x420c5a,'5a9501967aa193f850b78840034ee391758e066c8dec06d6a63bb14c49ffdcce'),(0x420c60,0x420c8a,'26c44be16f97318a2a65b91f650b449e8a26d86eb74d9b12b6b5209e1c7a17e1'),(0x480cb0,0x480fb0,'3fc706e4363b5a7785002282be0eab7f44d7636ae1a0e1774d94a78a44b2715b')]:
   self.assertEqual(hashlib.sha256(self.audit.exe.get_data(a-0x400000,b-a)).hexdigest(),digest)
  self.assertEqual(self.audit.exe.get_data(0x20c10,7).hex(),'8d8140010000c3')
 def test_all32_breed_pet_utility_cursor_slots(self):
  slots={0x28:0x420c10,0x34:0x48d490,0x54:0x420c30,0x58:0x420c60,0xd0:0x47f6f0,0xc0:0x480a70,0xc4:0x480cb0}
  for table in [0x5b7e28,0x5b88c0,0x5b92d8,0x5bbe20,0x5b64c8]:
   for slot,target in slots.items():self.assertEqual(struct.unpack('<I',self.audit.exe.get_data(table+slot-0x400000,4))[0],target)
  count=0
  for row,pe,_ in self.audit.modules():
   imports={x.address:x.ordinal for lib in pe.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
   for slot,target in slots.items():
    with self.subTest(module=row['name'],slot=hex(slot)):
     address=struct.unpack('<I',pe.get_data(row['vtableRva']+slot,4))[0];thunk=pe.get_data(address-0x10000000,6)
     self.assertEqual(thunk[:2],b'\xff\x25')
     self.assertEqual(self.audit.exports[imports[struct.unpack('<I',thunk[2:])[0]]][1],target)
   count+=1
  self.assertEqual(count,32)
 def test_picture_frame_inherits_complete_draw_point_body(self):
  import pefile
  from pathlib import Path
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource'/'Toyz'/'Yellow Picture Frame.toy'))
  self.assertEqual(struct.unpack('<I',p.get_data(0x249c+0x34,4))[0],0x10001ae8)
  self.assertEqual(p.get_data(0x1ae8,6),bytes.fromhex('ff2530230010'))
  imports={x.address:x.ordinal for lib in p.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
  self.assertEqual(imports[0x10002330],4324)
  self.assertEqual(self.audit.exports[4324][1],0x48d490)
if __name__=='__main__':unittest.main()
