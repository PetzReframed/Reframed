import hashlib,os,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class ApplicationReadySource(unittest.TestCase):
 def test_complete_ready_block_and_scene_capture_before_clear(self):
  pe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(pe.get_data(0x402af1-0x400000,82)).hexdigest(),'7e92eb533291b620bd2882074fc78a7ca344b15d16f8fc5ddd35cfb6ecf25311')
  self.assertEqual(pe.get_data(0x402b14-0x400000,14),bytes.fromhex('8b0d20a86600881d38a166008b01'))
