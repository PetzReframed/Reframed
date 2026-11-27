"""Mutable frame constraint/contact bodies and canonical dispatch evidence."""
import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeFrameConstraintsTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests()
 def read(self,a,n):return self.audit.exe.get_data(a-0x400000,n)
 def test_complete_bodies(self):
  for a,b,digest in [
   (0x485e20,0x486183,'15d07d7ce9220e3723b8c9cce54763f6b62b0c184e83d09a845fb00a16ae2aee'),
   (0x4861d0,0x4863c6,'2d2ef714f6ef904b41290f151c31dae97f50a040a29543e5fe37b31f629af76c'),
   (0x57df30,0x57dfa1,'6e40b532bcfaab1c28ce4b164560d482a8ab64371596fa3324245cc47fc60b10'),
   (0x57dfb0,0x57dffe,'9df5f0cc9b08ee2d32531fa734498a61d0e1f5f2508888c14c99f61a62c83e92'),
   (0x57e000,0x57e047,'accb96fd604932a9ed5369e1bfe68576d0f85ec710909e455f1bf25d091d38f3'),
   (0x486190,0x4861c4,'93a277ff3976b93406386ae0c6c228d71f451b15ec9bdd900f92e3044816d7f8'),
   (0x47f0c0,0x47f10e,'f6493f5a0a1ef63ec2ee299f38449fed9feed1a66a703ad2e37095deabaaf7ab'),
   (0x47e620,0x47e63e,'2090f1acd56526d1b0fe6c40080f010090552ebc15cb1a3a45be014bc090371f')]:
   self.assertEqual(hashlib.sha256(self.read(a,b-a)).hexdigest(),digest)
 def test_all32_breed_and_three_roots(self):
  slots={8:0x4cfdb0,12:0x4cfdb0,0x5c:0x57df30,0x60:0x57dfb0,0x64:0x57e000,0xe4:0x485e20,0xe8:0x57d6d0,0xec:0x486190,0xf0:0x4861d0,0xf8:0x47f0c0,0x18c:0x4206c0,0x374:0x4b6050}
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:
   for slot,target in slots.items():self.assertEqual(struct.unpack('<I',self.read(table+slot,4))[0],target)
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
 def test_area_crib_and_desktop_native_leaf_bodies(self):
  for table in [0x5b590c,0x5b7c54,0x5b7b10]:
   self.assertEqual(struct.unpack('<I',self.read(table+0xbc,4))[0],0x4a5b50)
   self.assertEqual(struct.unpack('<I',self.read(table+0x10c,4))[0],0x4cfdc0)
  self.assertEqual(self.read(0x4a5b50,5).hex(),'33c0c20400')
  self.assertEqual(self.read(0x4cfdc0,3).hex(),'c21000')
if __name__=='__main__':unittest.main()
