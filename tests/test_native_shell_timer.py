import os,unittest,hashlib
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for source evidence')
class NativeShellTimerTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab';cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_screensaver_configuration_is_not_clock(self):
  self.assertEqual(self.read(0x478400,6).hex(),'a1848a6600c3')
  self.assertEqual(hashlib.sha256(self.read(0x47a3a0,113)).hexdigest(),'81f99698cb79f5c0be839a441a36ab352c099db8aa7f23287a3b309e5385020c')
  for address,label in [(0x641880,b'SSV Slide Delay'),(0x641870,b'SSV Play Sound'),(0x64185c,b'SSV Showcase Msg'),(0x64189c,b'SSV Num Adopted')]:self.assertEqual(self.read(address,len(label)+1),label+b'\0')
 def test_native_registration_and_complete_dispatch(self):
  self.assertEqual(self.read(0x4022a8,15).hex(),'536a3268eb03000052ff15a0755a00')
  self.assertEqual(hashlib.sha256(self.read(0x404310,307)).hexdigest(),'54f8d558ba7f502d2dd9024153c07a74d169b263e0a3167f829c77e23907f6f1')
  self.assertEqual(self.read(0x403a30,19).hex(),'81fbeb0300000f8526fcffff8bcee8cd080000')
if __name__=='__main__':unittest.main()
