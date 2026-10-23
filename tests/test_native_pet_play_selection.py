import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativePetPlaySelectionTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_selectors_and_slots(self):
  self.assertEqual(hashlib.sha256(self.read(5711216,501)).hexdigest(),'fdb87ec11ad1ad9168f12413620d186972edf12dc02c799b6e8b598015c511f9')
  self.assertEqual(hashlib.sha256(self.read(5708368,543)).hexdigest(),'61bf6906465f563cf394b7ca5541247a7ba46c8e17640e5bf68f716f6a7a7cf3')
  for table in[0x5b7e28,0x5b88c0,0x5b92d8]:
   self.assertEqual(struct.unpack('<I',self.read(table+0x84c,4))[0],0x572570)
   self.assertEqual(struct.unpack('<I',self.read(table+0x83c,4))[0],0x571a50)
