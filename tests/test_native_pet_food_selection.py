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
