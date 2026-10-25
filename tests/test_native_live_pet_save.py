import os,unittest
from pathlib import Path
from hashlib import sha256
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original EXE required')
class LivePetSaveEvidence(unittest.TestCase):
 def test_complete_wrapper_registry_stride_force_argument_and_event_imports(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(sha256(read(0x57f770,0xc5)).hexdigest(),'0bfbedf3f7f7494be94e4d5dce43a2a20d1bd64761d247a0e7526faff43a9ef8')
  self.assertEqual(read(0x57f7b7,12),bytes.fromhex('8b066a018bceff90fc080000'))
  names={i.address:i.name for d in p.DIRECTORY_ENTRY_IMPORT for i in d.imports};self.assertEqual(names[0x5a71ec],b'ResetEvent');self.assertEqual(names[0x5a71f0],b'SetEvent')
  self.assertEqual(sha256(read(0x57e3b0,0x55)).hexdigest(),'1306552a86f14f91fb203d34135eecd674cad720d5f449cd35ad8a006cde5196')
  self.assertEqual(read(0x57e402,3),bytes.fromhex('c20400'))
