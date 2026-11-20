import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativePetGoalPauseTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_bodies(self):
  for address,length,digest in [(5578704, 1054, 'f21c5fdff205654777f8a26b96b8bcbbd8b207b10078e5aca258fef6c205969f'), (5045744, 11, 'aff2ae5d398814da9b2e99b544fe470f85f00824183cc2313077aa27f9131133'), (5091744, 35, '861e308831c20017183858a4367ccd25e829c274f4c1ff1006f2223318223bf3')]:
   self.assertEqual(hashlib.sha256(self.read(address,length)).hexdigest(),digest)
 def test_native_dispatch_and_null_accessor(self):
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',self.read(table+0x2dc,4))[0],0x551fd0)
  self.assertEqual(self.read(0x4eace0,6),bytes.fromhex('a1f8ac6600c3'))

 def test_goal_pause_execute(self):
  self.assertEqual(hashlib.sha256(self.read(0x545140,312)).hexdigest(),'9fb24f63a9bba9dc3cae99f94f5352c7e12e10a0bdd4ca70576a00bef855af97')

 def test_metascript_plan_execute_and_tables(self):
  self.assertEqual(hashlib.sha256(self.read(0x5604e0,411)).hexdigest(),'404bc4d4dab1f5aacd79938ad8a71d9f62e76ebb1e7d2b5c5f0ef7f94942037b')

 def test_reached_pause_and_metascript_descriptor_slots(self):
  self.assertEqual(struct.unpack('<I',self.read(0x5be72c+4,4))[0],0x545140)
  self.assertEqual(struct.unpack('<I',self.read(0x5bed98+4,4))[0],0x5604e0)
  self.assertEqual(list(self.read(0x560670,11)),[0,4,4,4,1,4,4,4,2,4,3])
