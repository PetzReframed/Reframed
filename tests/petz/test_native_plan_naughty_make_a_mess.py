import hashlib,os,struct,unittest
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class NaughtyMakeAMessEvidence(unittest.TestCase):
 def test_complete_body_phase_tables_descriptor_and_exception_owners(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();p=NativeBreedStartupValuesTests.exe
  read=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x570c00,0x55d)).hexdigest(),'8bcc30b3bf2fd2c9081b3d7c2f71f514c836b707b2032c20c8de51575034103c')
  self.assertEqual(struct.unpack('<I',read(0x5beddc,4))[0],0x570c00)
  self.assertEqual(hashlib.sha256(read(0x571160,137)).hexdigest(),'1fa13e9be36ce499d7429d70c4359d90f9728a24cf60a73ca777daaa0ad86eb9')
  table=struct.unpack('<16I',read(0x571160,64));indices=read(0x5711a0,73)
  self.assertEqual([(i,table[n]) for i,n in enumerate(indices) if n!=15],[(0,0x570d38),(4,0x570e9d),(8,0x570ec8),(11,0x570f65),(12,0x571055),(13,0x570f78),(14,0x570fa5),(16,0x570fce),(18,0x571020),(20,0x571049),(23,0x571095),(24,0x571055),(25,0x571068),(26,0x570f52),(27,0x571095),(68,0x5710a8),(72,0x5710da)])
  self.assertEqual(struct.unpack('<12I',read(0x5e87d8,48)),(0x19930520,2,0x5e87f8,0,0,0,0,0,0xffffffff,0x5a3cc0,0xffffffff,0x5a3cc8))
  self.assertEqual(hashlib.sha256(read(0x5a3cc0,26)).hexdigest(),'3b1a70c976d6303857c10d5f7880bd04cb5e691e1a3dce9d6fc58e738eea4a18')
