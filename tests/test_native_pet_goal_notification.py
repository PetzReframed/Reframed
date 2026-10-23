import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativePetGoalNotificationTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_bodies(self):
  for address,length,digest in [(5744464, 791, 'ec57093c6f8a04709a4fdc4433bcd4854b35b30cc4ce1a14e4a606cbd0424686'), (5352176, 83, 'bded42f3161ba6deb2d3e0258ad6e9059403424e89a2934fc268ade69cfaca6e'), (5245184, 126, 'dccf9c3abd700e36f46ee1154cce003f695d89ca69219a43a995113cbff1dbb3'), (5356368, 33, '1eac461ff1e175df2a65a240fa667351ca6940a9abb5a57917b097bbf67cc01b'), (5156064, 6, 'fd2b2f2f2304fe80589cbc3c1e9a7745d4199df5a33275488afb604b7c83a022')]:
   self.assertEqual(hashlib.sha256(self.read(address,length)).hexdigest(),digest)
 def test_native_dispatch_and_null_accessor(self):
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',self.read(table+0x8a8,4))[0],0x57a750)
  self.assertEqual(struct.unpack('<I',self.read(0x5bf1ec+0x54,4))[0],0x51bb50)
  self.assertEqual(self.read(0x4eace0,6),bytes.fromhex('a1f8ac6600c3'))
