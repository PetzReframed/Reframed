import hashlib,os,struct,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeCaseConstructionTests(unittest.TestCase):
 def test_complete_constructor_and_native_unwind_owners(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab');pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  for a,b,digest in [(0x4e0a30,0x4e0ef5,'99c312ea2cef11ce1425e276a2c37835214ae8a6907f3a3ece6e8fbf3961e147'),(0x59ba20,0x59bad7,'a466607ed6905c6784f61b09c7028dd357b0b56e90cabb67c164b245898417f1'),(0x5dfa50,0x5dfa70,'82047313b7ae588bd8d4165c49f0f99a8c587d943e29e94ae607f0275098df7a'),(0x5dfa70,0x5dfac8,'56ca2b4e8704acd41cfd521f5c50432c6fb2ace83c853c6002d58d1b9055d44d'),(0x4e0f40,0x4e0f57,'b5786830ebebc339c127cbdf14739b5d119cd1f11329bcae180463310514cf1e')]:self.assertEqual(hashlib.sha256(read(a,b-a)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<ii',read(0x5ba8c4,8)),(-0x130,0x4280));self.assertEqual(struct.unpack('<ii',read(0x5ba8bc,8)),(-4,0xf7c))
  self.assertEqual(struct.unpack('<I',read(0x5ba5c8+0x188,4))[0],0x4e0f00);self.assertEqual(read(0x4e0f00,6),bytes.fromhex('66b8c900c390'))
  self.assertEqual(read(0x4e0e90,6),bytes.fromhex('ff15a8735a00'))

  self.assertEqual(read(0x4b931f,6),bytes.fromhex('c70000645b00'))
