import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativePetGoalTargetInfoTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_target_query_and_relationship_pair(self):
  self.assertEqual(hashlib.sha256(self.read(5722592,542)).hexdigest(),'64cc6017f9876a782e8e625d6f735294cff2c49a5a4e8af45c7fffb2e42f4003')
  self.assertEqual(hashlib.sha256(self.read(5452144,16)).hexdigest(),'09b2acfb55974cb63a7e470b0ab32349b10eb80ea7c29e53dd4467c2f3aea7c9')
  self.assertEqual(hashlib.sha256(self.read(5441648,33)).hexdigest(),'a8cdb45f2cc217072da9a88dc38515473a4fc94123d5682598a36d07a2d871eb')
  self.assertEqual(hashlib.sha256(self.read(5444672,128)).hexdigest(),'936cd184a771921c71af51e5e4935a766295f34c3cafa7e28287191e66f27478')
  self.assertEqual(self.read(0x5753e3,6),bytes.fromhex('ff9790070000'))
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',self.read(table+0x790,4))[0],0x4ffd90)
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',self.read(table+0x760,4))[0],0x5751e0)
