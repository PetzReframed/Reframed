import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativePetFoodSelectionTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_food_selection(self):
  self.assertEqual(hashlib.sha256(self.read(0x4fef80,191)).hexdigest(),'1c626aff83e084ffb933679aa5d2db042321b8303fb52f726476a97d46877feb')
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',self.read(table+0x4e0,4))[0],0x4fef80)
 def test_complete_candidate_selection_and_snapshot_query(self):
  for address,size,digest in [(0x4b61e0,803,'a12bfd6fdf0515d7564f30f6d03b1253db9ab76c4aaff7098a7e3af964545298'),(0x41b990,359,'be2f8d586f1991ca70b0a9f57665dd3b42fc4fd27d8e3d06e3f847a4ffe58b58')]:
   self.assertEqual(hashlib.sha256(self.read(address,size)).hexdigest(),digest)
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',self.read(table+0x380,4))[0],0x4b61e0)
 def test_the_food_search_leaves_water_out_and_the_eat_goal_ranks_it_low(self):
  # All four +380 searches of 4fef80 carry the term (adjective 7, test 3, 14): push 14, push 3, push 7.
  body=self.read(0x4fef80,191);term=bytes.fromhex('6a0e6a036a07')
  self.assertEqual([0x4fef80+i for i in range(len(body)) if body[i:i+6]==term],[0x4fef9d,0x4fefbd,0x4feffd,0x4ff023])
  # AdjMatch::Test 4ca4b0: test 3 is the fourth arm of its jump table and ends in setne (not equal).
  self.assertEqual(struct.unpack('<I',self.read(0x4ca5dc+12,4))[0],0x4ca54d);self.assertEqual(self.read(0x4ca569,6).hex(),'3bc25f0f95c1')
  # GoalEat::Filter 53c040: a target whose adjective 7 is 14 sets bl (53c46f..53c47c); bl keeps it out of
  # priority 99 (53c493) and 98 (53c4cd); what is left is priority 75 below Fullness 20 (53c582..53c597).
  for address,data in [(0x53c46f,'6a07ff908c01000083f80e7504b301eb02'),(0x53c482,'8b84248000000083f80a7d2183fd0a7e1c84db7518'),(0x53c4cd,'84db7518'),(0x53c582,'83bc2480000000140f8d15feffff'),(0x53c590,'8b94248c000000c7024b000000')]:
   self.assertEqual(self.read(address,len(data)//2).hex(),data)
