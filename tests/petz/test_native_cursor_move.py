import hashlib, os, struct, unittest
from pathlib import Path
import pefile

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'original executable required')
class CursorMoveEvidence(unittest.TestCase):
 def test_complete_body_and_user32_imports(self):
  image=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  body=image.get_data(0x5f250,0xb2)
  self.assertEqual(hashlib.sha256(body).hexdigest(),'7cb72ff021d74aa66ab6f88c510de48e95aae2f88f2ea39b09c063d913b5b4b3')
  imports={symbol.address:symbol.name for dll in image.DIRECTORY_ENTRY_IMPORT for symbol in dll.imports}
  for address,name in [(0x5a7554,b'ClientToScreen'),(0x5a74d4,b'ClipCursor'),(0x5a74d0,b'SetCursorPos')]:
   self.assertEqual(imports[address],name)
   self.assertIn(b'\xff\x15'+struct.pack('<I',address),body)
  self.assertEqual(image.get_data(0x98f0,1),b'\xc3')
