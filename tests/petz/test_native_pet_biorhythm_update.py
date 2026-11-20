import os,unittest,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class BiorhythmEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab';cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_bodies(self):
  for a,n,h in [(0x45b6a0,20,"10406467c5d9e52d0cdb4cb2325b2d236825f40d5f5bdd1c695aebd0ee4eb5ec"),(0x45b6c0,20,"10d1b788c9f77fd13c0e29242cb4113d42bf3f9bc6590df674e14c40722d1842"),(0x51e410,1280,'6a58e2b8529aee6de95d5ce79dcf9cba2af5fbdc5d224a87872da7ab4f12539a'),(0x45b740,463,'7319f65404370b51205e4310fbee4b8ad4b8e83e7f0b61e7314d1fcdd8bf52a6'),(0x5304f0,99,'8b362ff1646f0a6a4faad335b110adb99ea5a243eacd49a49633fc0b6e06fc25'),(0x45b590,272,'b56857170f78cfa6edb6dfb8f73386b1fa11a6edd429ada15c6078e047f4fa26')]:self.assertEqual(hashlib.sha256(self.read(a,n)).hexdigest(),h)
 def test_canonical_slots_and_phase_initializer(self):
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',self.read(table+0x4fc,4))[0],0x51e410)
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',self.read(table+0x790,4))[0],0x4ffd90) #PushEvent
  self.assertEqual(self.read(0x51e7ee,24).hex(),'8b3ee8abbdf9ff50e8e5c4fcff506a338bceff9790070000') #cursor 4ba5a0, Empty 4eace0, event 51, +790
  self.assertEqual(struct.unpack('<5I',self.read(0x5a95bc+8,20)),(0x45b740,0x45b580,0x45b590,0x45b6a0,0x45b6c0))
  self.assertEqual(struct.unpack('<d',self.read(0x5a95b0,8))[0],6.283185307179586)
  self.assertEqual(self.read(0x45b990,23).hex(),'a1b0955a008b0db4955a00a3e8316600890dec316600c3')
if __name__=='__main__':unittest.main()
