import hashlib,os,struct,unittest
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class CursorAffectionPlanEvidence(unittest.TestCase):
 def test_complete_body_descriptor_and_phase_table(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();p=NativeBreedStartupValuesTests.exe
  read=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x552a40,0x3b5)).hexdigest(),'34fe2d31e509c175ee64b5af37fc2395964534685e7e7e2a127a66e77cead8c7')
  self.assertEqual(struct.unpack('<I',read(0x5bec08+4,4))[0],0x552a40)
  self.assertEqual(read(0x552a40,3),bytes.fromhex('83ec18'))
  table=struct.unpack('<13I',read(0x552df8,52));indices=read(0x552e2c,23)
  self.assertEqual(table,(0x552a9c,0x552b0b,0x552b2e,0x552baf,0x552bf1,0x552c15,0x552c67,0x552cb6,0x552cee,0x552d21,0x552d5b,0x552d65,0x552d94))
  self.assertEqual(list(indices),[0,12,1,12,2,3,12,4,5,6,7,12,8,12,12,12,9,12,12,12,10,12,11])
  self.assertEqual(read(0x4ba5a0,6),bytes.fromhex('a138a36600c3'))
  self.assertEqual(read(0x4783f0,6),bytes.fromhex('a1808a6600c3'))
