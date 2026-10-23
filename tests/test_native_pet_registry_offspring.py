import os,unittest,hashlib
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativePetRegistryOffspringTests(unittest.TestCase):
 def test_complete_offspring_path_builder_and_timestamp_growth(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab');pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  for a,n,digest in [(0x4d96ac,363,'5e4827b518ad04f6aec44374133b461fc25e948b1b5d315df693862255ffa388'),(0x4c9140,73,'dc954fa66a56874267e1b5d7c8bf8730afec6f8133bd466e11ef68396e6c08f5'),(0x48fae0,159,'c44acf12fc1d299945d3a7cd7bfe13d1d2001a3fa4ae1524e30590575474a130')]:self.assertEqual(hashlib.sha256(read(a,n)).hexdigest(),digest)
  for a,text in [(0x6492a4,b'.dog'),(0x64929c,b'.cat'),(0x6490b4,b'\\Resource\\Dogz\\'),(0x6490a4,b'\\Resource\\Catz\\'),(0x63fac4,b'%s%s%s')]:self.assertEqual(read(a,len(text)+1),text+b'\0')
  imports={x.address:x.name for lib in pe.DIRECTORY_ENTRY_IMPORT for x in lib.imports};self.assertEqual(imports[0x5a7324],b'sprintf')
