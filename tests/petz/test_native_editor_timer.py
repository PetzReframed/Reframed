import hashlib, os, struct, unittest
from pathlib import Path

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'original game required')
class EditorTimerSource(unittest.TestCase):
 def setUp(self):
  import pefile
  root=Path(os.environ['PETZ_GAME_DIR'])
  editor=root/'Resource'/'Area'/'Editor.env';exe=root/'Petz 5.exe'
  self.assertEqual(hashlib.sha256(editor.read_bytes()).hexdigest(),'7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba')
  self.assertEqual(hashlib.sha256(exe.read_bytes()).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  self.pe=pefile.PE(str(editor));self.exe=pefile.PE(str(exe))
 def test_complete_listener_callback_and_control_invalidation_bodies(self):
  for rva,size,digest in [(0x11c0,37,'0538acbb303fa49e26f355f4f8d224f3d5fb9ce989b5829977e3c8a65751d7de'),(0x134a0,397,'050d04faf3572307abfe33a58bd02a576bf1478d0b8421643af9af13f4e2980b'),(0x13630,167,'a65ba93bfc277450451ef9726d856472fa5c1b60089ca0bdd2a87d5869ed33b7')]:
   self.assertEqual(hashlib.sha256(self.pe.get_data(rva,size)).hexdigest(),digest)
  self.assertEqual(self.pe.get_data(0x134a0,3),bytes.fromhex('83ec08'))
  self.assertEqual(self.pe.get_data(0x13630,3),bytes.fromhex('83ec28'))
 def test_actual_timer_table_and_imported_editor_singleton_not_area_listener_or_current_scene(self):
  self.assertEqual(struct.unpack('<I',self.pe.get_data(0x2041c,4))[0],0x100011c0)
  self.assertEqual(struct.unpack('<I',self.pe.get_data(0x202a4,4))[0],0x1000e6b0)
  self.assertIn(bytes.fromhex('c785c00d00001c040210'),self.pe.get_data(0xa440,0xb40a-0xa440))
  imports={s.address:s for d in self.pe.DIRECTORY_ENTRY_IMPORT for s in d.imports};exports={s.ordinal:s.address+0x400000 for s in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  self.assertEqual(exports[imports[0x1001d1b4].ordinal],0x66a800)
  self.assertEqual(exports[imports[0x1001d720].ordinal],0x6587c0)
  self.assertEqual(exports[imports[0x1001d4d8].ordinal],0x4783f0)
  self.assertEqual(self.pe.get_data(0x24698+8,11),b'.?AVArea@@\0')
  self.assertEqual(self.pe.get_data(0x246b0+8,18),b'.?AVArea_Editor@@\0')
 def test_geometry_and_popup_imports_match_real_win32_abi(self):
  imports={s.address:s.name for d in self.pe.DIRECTORY_ENTRY_IMPORT for s in d.imports}
  for address,name in [(0x1001d7a0,b'DestroyWindow'),(0x1001d7a8,b'GetDlgItem'),(0x1001d7d8,b'TrackPopupMenu'),(0x1001d7dc,b'ReleaseCapture'),(0x1001d7e0,b'GetCapture'),(0x1001d7e4,b'ClientToScreen'),(0x1001d7e8,b'InvalidateRect'),(0x1001d7ec,b'OffsetRect'),(0x1001d7f0,b'GetClientRect'),(0x1001d834,b'GetWindowRect'),(0x1001d838,b'ScreenToClient')]:
   self.assertEqual(imports[address],name)
  self.assertEqual(self.pe.get_data(0x13563,9),bytes.fromhex('6a0250ff15d8d70110'))
 def test_complete_imported_frame_count_uses_signed_count_and_sum(self):
  imports={s.address:s.ordinal for d in self.pe.DIRECTORY_ENTRY_IMPORT for s in d.imports};exports={s.ordinal:s.address+0x400000 for s in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  self.assertEqual(exports[imports[0x1001d100]],0x435a30)
  self.assertEqual(hashlib.sha256(self.exe.get_data(0x35a30,60)).hexdigest(),'f475694a974f8381af2bf55fc99640b24352a37b6b27042a703ee31cec9deb5d')
