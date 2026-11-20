import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeGoalPlaySpriteFilterTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_filter_and_original_name(self):
  self.assertEqual(hashlib.sha256(self.read(0x545ac0,1891)).hexdigest(),'6d1638622bbf544793ef46da120f86085a0a23ab7d515fc1ef381d0a987f35f4')
  self.assertEqual(struct.unpack('<I',self.read(0x5be754+12,4))[0],0x545ac0)
  self.assertEqual(self.read(6622444,15),b'playWithSprite\x00')
  self.assertEqual(struct.unpack('<d',self.read(0x5bf4d8,8))[0],2.5)
  self.assertEqual(struct.unpack('<d',self.read(0x5ae378,8))[0],1.5)
  self.assertEqual(struct.unpack('<d',self.read(0x5a9570,8))[0],0.5)
