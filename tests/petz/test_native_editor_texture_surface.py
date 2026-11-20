import hashlib, os, struct, unittest
from pathlib import Path

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'original game required')
class EditorTextureSurfaceSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  import pefile
  root=Path(os.environ['PETZ_GAME_DIR']);editor=root/'Resource'/'Area'/'Editor.env';exe=root/'Petz 5.exe'
  if hashlib.sha256(editor.read_bytes()).hexdigest()!='7b0584743d79996b72d035d32c6709caa25522cc533efd23267b2387a0c7c7ba':raise AssertionError('verified Editor required')
  if hashlib.sha256(exe.read_bytes()).hexdigest()!='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab':raise AssertionError('verified executable required')
  cls.editor=pefile.PE(str(editor));cls.exe=pefile.PE(str(exe))
 def test_editor_surface_virtuals_import_complete_original_drawport_bodies(self):
  imports={s.address:s.ordinal for d in self.editor.DIRECTORY_ENTRY_IMPORT for s in d.imports};exports={s.ordinal:s.address+0x400000 for s in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for slot,target,n,digest in [(4,0x469860,7,'b8daa47a1e2c23c0d84bc9ac1de08473d93f8b72166ba2ff5b06db32826f2236'),(8,0x4098f0,1,hashlib.sha256(b'\xc3').hexdigest()),(12,0x469800,36,'356c13a4ee62888bb12d9eb76dc870c56910f8128ed2bdc0c12515c6d9245691'),(16,0x45b520,4,'0b78473b3a56c63ff2a64431fb600078066cbe407d3dee7ea8fd7575bd7f82d5'),(20,0x469710,18,'29782501d0ae3bf786e12d94044486d09ea92b6b63c13a8d3c82786970cee27c'),(28,0x469830,4,'916ae10aa3fd76a4d5b25b2fb66e9df0fd04957c7ab10930268d1ed7808be689')]:
   thunk=struct.unpack('<I',self.editor.get_data(0x2043c+slot,4))[0];code=self.editor.get_data(thunk-0x10000000,6)
   self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]]],target)
   self.assertEqual(hashlib.sha256(self.exe.get_data(target-0x400000,n)).hexdigest(),digest)
 def test_sprite_cast_has_unambiguous_zero_offset_editor_drawport_base(self):
  read=lambda va,n:self.editor.get_data(va-0x10000000,n);word=lambda va:struct.unpack('<I',read(va,4))[0]
  col=word(0x10020438);hierarchy=word(col+16);count,array=struct.unpack('<II',read(hierarchy+8,8));self.assertEqual(count,2)
  for i,name in enumerate([b'.?AVXDrawPort@@',b'.?AVXAbstractDraw@@']):
   base=word(array+i*4);self.assertEqual(read(word(base)+8,60).split(b'\0')[0],name)
   self.assertEqual(struct.unpack('<iiiI',read(base+8,16)),(0,-1,0,0))
  self.assertEqual(self.exe.get_data(0x23e178+8,60).split(b'\0')[0],b'.?AVXAbstractDraw@@')
  self.assertEqual(self.exe.get_data(0x23e198+8,60).split(b'\0')[0],b'.?AVXDrawPort@@')
