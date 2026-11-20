import hashlib, os, struct, unittest
from pathlib import Path

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'original game required')
class EditorPhysicsAreaSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  import pefile
  root=Path(os.environ['PETZ_GAME_DIR']);path=root/'Resource'/'Area'/'Editor.env'
  if hashlib.sha256(path.read_bytes()).hexdigest()!='7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba':raise AssertionError('verified Editor required')
  cls.editor=pefile.PE(str(path));cls.exe=pefile.PE(str(root/'Petz 5.exe'))
 def test_inherited_physics_virtual_imports_and_original_custom_targets(self):
  imports={s.address:s.ordinal for d in self.editor.DIRECTORY_ENTRY_IMPORT for s in d.imports};exports={s.ordinal:s.address+0x400000 for s in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for slot,target in [(0xa4,0x4ad4f0),(0xac,0x4ae420),(0xc0,0x4afda0),(0xc4,0x4afe60)]:
   thunk=struct.unpack('<I',self.editor.get_data(0x202dc+slot,4))[0];code=self.editor.get_data(thunk-0x10000000,6)
   self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]]],target)
  self.assertEqual(struct.unpack('<I',self.editor.get_data(0x202dc+0xd8,4))[0],0x1000ec00)
  self.assertEqual(struct.unpack('<I',self.editor.get_data(0x202dc+0xf0,4))[0],0x1000f010)
 def test_complete_region_property_bounce_and_bounds_bodies(self):
  for rva,size,digest in [(0xe520,400,'414bd3d23870b2af918de9b159970c11fac4adde15e9e5e93919233434e35147'),(0xec00,45,'fcfa95dd4eacb2a40bf933e204c393e4dd0cd0f1e3cf22f9dc1d8b8d3ba9bef0')]:
   self.assertEqual(hashlib.sha256(self.editor.get_data(rva,size)).hexdigest(),digest)
  self.assertEqual(self.editor.get_data(0xf010,27),bytes.fromhex('568b74240856ff157cd101108b46040518fcffff8946045ec20400'))
  self.assertEqual(struct.unpack('<dd',self.editor.get_data(0x20468,16)),(0.01,0.009900990099009901))
  self.assertEqual(self.editor.get_data(0xec05,5),b'\x68'+struct.pack('<i',-9911))

 def test_editor_mouse_gate_inherited_false_and_live_region_count_override(self):
  self.assertEqual(struct.unpack('<I',self.editor.get_data(0x202dc+0xe4,4))[0],0x1001a7f2)
  code=self.editor.get_data(0x1a7f2,6);self.assertEqual(code,bytes.fromhex('ff2518d60110'))
  entry=next(s for d in self.editor.DIRECTORY_ENTRY_IMPORT for s in d.imports if s.address==0x1001d618)
  export=next(s for s in self.exe.DIRECTORY_ENTRY_EXPORT.symbols if s.ordinal==entry.ordinal)
  self.assertEqual(export.address+0x400000,0x4b2670);self.assertEqual(self.exe.get_data(export.address,3),bytes.fromhex('32c0c3'))
  self.assertEqual(struct.unpack('<I',self.editor.get_data(0x202dc+0xe8,4))[0],0x1000b420)
  self.assertEqual(self.editor.get_data(0xb420,14),bytes.fromhex('8b91040d000033c085d20f95c0c3'))
