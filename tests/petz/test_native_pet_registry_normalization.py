import os,unittest,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativePetRegistryNormalizationTests(unittest.TestCase):
 def test_full_normalization_tail_imports_constant_and_trait_table(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab');pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x4d982f,691)).hexdigest(),'d3148261963563386a02f36100acdc98c6bcc19092d54b345073ddf5a0361bea')
  imports={x.address:x.name for lib in pe.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
  self.assertEqual(imports[0x5a740c],b'time');self.assertEqual(imports[0x5a742c],b'difftime');self.assertEqual(imports[0x5a71ec],b'ResetEvent')
  self.assertEqual(struct.unpack('<d',read(0x5b9db0,8))[0],0.000011574074074074073)
  self.assertEqual(struct.unpack('<III',read(0x5a95bc+12,12)),(0x45b580,0x45b590,0x45b6a0))
  self.assertEqual(read(0x45b580,4),bytes.fromhex('8b4104c3'))
