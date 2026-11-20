import os,struct,hashlib,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class AreaSoundEvidence(unittest.TestCase):
 def test_complete_sound_wrappers_and_random_range(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(724336,73)).hexdigest(),'083e24b3e18f26c170403cdae4a7ace59d1ede939fe3442476080a4cf472ab6f')
  self.assertEqual(hashlib.sha256(p.get_data(724416,90)).hexdigest(),'0a3a336cb1f0e6a1979224cc0192bedf008f0e931eae7d1fc862eeb24092c0c2')
  self.assertEqual(hashlib.sha256(p.get_data(592832,41)).hexdigest(),'5e9b6a82e28637af7d06d22205b9c6c88baf07bd98567ddcaa1fb1e5a7d8b20c')
  m=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Area/Adoption Center.env'));imports={i.address:i.ordinal for d in m.DIRECTORY_ENTRY_IMPORT for i in d.imports};exports={i.ordinal:i.address+0x400000 for i in p.DIRECTORY_ENTRY_EXPORT.symbols}
  for slot,target in [(0x12c,0x4b0d70),(0x130,0x4b0dc0)]:
   thunk=struct.unpack('<I',m.get_data(0x5cc0+slot,4))[0]-0x10000000;self.assertEqual(m.get_data(thunk,2),bytes.fromhex('ff25'));self.assertEqual(exports[imports[struct.unpack('<I',m.get_data(thunk+2,4))[0]]],target)
