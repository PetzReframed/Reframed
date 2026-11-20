import hashlib,os,struct,unittest
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class WantAttentionPlanEvidence(unittest.TestCase):
 def test_complete_body_descriptor_jump_table_and_selection(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();p=NativeBreedStartupValuesTests.exe
  read=lambda a,n:p.get_data(a-0x400000,n)
  # PlanWantAttention::Execute 56d4f0..56d75c (621 bytes, no automatic storage) and its 5bec38 descriptor table.
  self.assertEqual(hashlib.sha256(read(0x56d4f0,621)).hexdigest(),'c7826032b3429ba7281ecc80e0dd688dee24ef9d3cd2ed6e17712c4f85e20d46')
  self.assertEqual(struct.unpack('<I',read(0x5bec38+4,4))[0],0x56d4f0)
  self.assertEqual(read(0x56d75a,3),bytes.fromhex('c20800'))
  self.assertEqual(struct.unpack('<13I',read(0x56d760,52)),(0x56d53d,0x56d5a7,0x56d5a7,0x56d5a7,0x56d5e8,0x56d5a7,0x56d5a7,0x56d6fa,0x56d656,0x56d69f,0x56d6da,0x56d5a7,0x56d70f))
  # Phase4 side: angle < -128 or > 0 gives 64, else -64 (56d61c..56d637).
  self.assertEqual(read(0x56d61c,0x1b),bytes.fromhex('83f8808986803c00007c103bc37f0cc786803c0000c0ffffffeb0a'))
  # GoalAffectionToCursor 536e40 stores plan 0x6b (107) at token+44 after +18c(1)==1.
  self.assertIn(bytes.fromhex('c747446b000000'),read(0x536e40,0x1b0))
