"""Reached Yellow Picture Frame pickup dispatch is inherited through actual PE thunks."""
import hashlib,os,struct,unittest
from pathlib import Path
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original game required')
class PictureFramePickupEvidence(unittest.TestCase):
 def test_original_module_and_all_reached_attachment_targets(self):
  import pefile
  root=Path(os.environ['PETZ_GAME_DIR']);path=root/'Resource'/'Toyz'/'Yellow Picture Frame.toy'
  self.assertEqual(hashlib.sha256(path.read_bytes()).hexdigest(),'04e6fedf42ef597a4b1f9d95237f5afddab5c520370be30693cb40c8d468d3fb')
  module=pefile.PE(str(path));exe=pefile.PE(str(root/'Petz 5.exe'));imports={x.address:x.ordinal for d in module.DIRECTORY_ENTRY_IMPORT for x in d.imports};exports={x.ordinal:x.address+0x400000 for x in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for slot,target in [(0x18c,0x4206c0),(0x10,0x4b2670),(0x1c,0x4b2670),(0x26c,0x420b10),(0x270,0x420b30),(0x214,0x420940),(0xfc,0x47f200),(0x104,0x47f3a0),(0x220,0x4a86e0),(0x280,0x420b60),(0x288,0x420b80),(0x2b0,0x4cfdc0),(0x21c,0x420960)]:
   with self.subTest(slot=hex(slot)):
    address=struct.unpack('<I',module.get_data(0x249c+slot,4))[0];code=module.get_data(address-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]]],target)
 def test_carried_frame_grabbed_update_imports(self):
  # The scene soak carried the frame on the cursor: Alpo RunUpdateGrabbed 4a7780 (+1a0) and its +34/+38/+40.
  import pefile
  root=Path(os.environ['PETZ_GAME_DIR']);module=pefile.PE(str(root/'Resource'/'Toyz'/'Yellow Picture Frame.toy'));exe=pefile.PE(str(root/'Petz 5.exe'))
  imports={x.address:x.ordinal for d in module.DIRECTORY_ENTRY_IMPORT for x in d.imports};exports={x.ordinal:x.address+0x400000 for x in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for slot,target in [(0x1a0,0x4a7780),(0x34,0x48d490),(0x38,0x4a80a0),(0x40,0x4a82b0)]:
   with self.subTest(slot=hex(slot)):
    address=struct.unpack('<I',module.get_data(0x249c+slot,4))[0];code=module.get_data(address-0x10000000,6);self.assertEqual(code[:2],bytes.fromhex('ff25'));self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]]],target)
