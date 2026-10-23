import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeGoalSinkDrinkFilterTests(unittest.TestCase):
 def test_complete_filter_and_case_sensitive_name(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x54a640,1289)).hexdigest(),'b97d9d0a0e1af2c4cb409c47c65885427fc86e27cb307d850da11ad66a77d909')
  self.assertEqual(struct.unpack('<I',read(0x5be880+12,4))[0],0x54a640)
  self.assertEqual(read(0x64ff78,5),b'Sink\0')
  self.assertEqual(read(6606788,10),b'sinkDrink\0')
