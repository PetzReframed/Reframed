"""Tall Stool reuses the exact Short Stool executable bodies with distinct original art."""
import hashlib,json,os,struct,unittest
from pathlib import Path
import pefile
from server.petz.ui_assets import decode_ui_sprite
from tests.petz.test_native_sprite_stool import EXE_BODIES,MODULE_BODIES
from tools.petz.assets.source import game_file
ROOT=Path(__file__).parents[2]
GAME=Path(os.environ.get('PETZ_GAME_DIR',''))
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class TallStoolSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.path=game_file('Resource/Toyz/Tall Stool.toy');cls.pe=pefile.PE(data=cls.path.read_bytes());cls.short=pefile.PE(data=game_file('Resource/Toyz/Short Stool.toy').read_bytes());cls.exe=pefile.PE(str(GAME/'Petz 5.exe'))
 def resources(self):
  return {(str(t.name if t.name is not None else t.id),str(n.name if n.name is not None else n.id),str(lang.id)):(lang.data.struct,self.pe.get_data(lang.data.struct.OffsetToData,lang.data.struct.Size))for t in self.pe.DIRECTORY_ENTRY_RESOURCE.entries for n in t.directory.entries for lang in n.directory.entries}
 def test_complete_original_code_and_imports_are_identical_to_short_stool(self):
  self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(),'a9a427e562db3bb3f7bc0c126008fe9aac399841c7c6a3383ebf244410e969bc')
  a=next(s for s in self.pe.sections if s.Name.startswith(b'.text'));b=next(s for s in self.short.sections if s.Name.startswith(b'.text'));self.assertEqual(a.Misc_VirtualSize,3251);self.assertEqual(self.pe.get_data(a.VirtualAddress,3251),self.short.get_data(b.VirtualAddress,b.Misc_VirtualSize))
  imports=lambda p:[(d.dll,[(v.address,v.ordinal,v.name)for v in d.imports])for d in p.DIRECTORY_ENTRY_IMPORT]
  self.assertEqual(imports(self.pe),imports(self.short))
  for addr,(size,digest)in MODULE_BODIES.items():self.assertEqual(hashlib.sha256(self.pe.get_data(addr,size)).hexdigest(),digest)
  for addr,(size,digest)in EXE_BODIES.items():self.assertEqual(hashlib.sha256(self.exe.get_data(addr-0x400000,size)).hexdigest(),digest)
 def test_canonical_layout_factory_and_ledge_ownership_imports(self):
  exports={e.ordinal:0x400000+e.address for e in self.exe.DIRECTORY_ENTRY_EXPORT.symbols};imports={i.address:exports.get(i.ordinal)for d in self.pe.DIRECTORY_ENTRY_IMPORT for i in d.imports}
  for table,slot,target in [(0x2490,0,0x100011d0),(0x2490,0x1fc,0x4a4150),(0x2490,0x200,0x4a4270),(0x2490,0x2e4,0x100012a0),(0x2490,0x2ec,0x10001330),(0x245c,8,0x4a45b0)]:
   ptr=self.pe.get_dword_at_rva(table+slot)
   if target<0x10000000:self.assertEqual(self.pe.get_data(ptr-0x10000000,2),b'\xff\x25');ptr=imports[self.pe.get_dword_at_rva(ptr-0x10000000+2)]
   self.assertEqual(ptr,target)
  self.assertEqual(struct.unpack('<ii',self.pe.get_data(0x2788,8)),(-0x130,0x3b48));self.assertIn(bytes.fromhex('68843c0000'),self.pe.get_data(0x1390,260))
  self.assertEqual(self.pe.get_data(0x2490,0x2f0),self.short.get_data(0x2490,0x2f0))
  # Module1110 and base4a3fa0 each own flag/receiver automatic DWORDs.
  self.assertEqual(self.pe.get_data(0x1125,3),bytes.fromhex('83ec08'))
  self.assertEqual(self.exe.get_data(0xa3fb5,3),bytes.fromhex('83ec08'))
  self.assertEqual(self.pe.get_data(0x1131,4),bytes.fromhex('89742408'))
  self.assertEqual(self.exe.get_data(0xa3fc4,4),bytes.fromhex('8974240c'))
 def test_distinct_tall_art_dimensions_and_complete_frame_groups(self):
  resources=self.resources();main=decode_ui_sprite(resources['SPR','STOL_T1','1033'][1]);away=decode_ui_sprite(resources['SPR','STOL_T1_AWAY','1033'][1])
  self.assertEqual({k:len(v)for k,v in main.items()},{'GrabbedA':1,'DroppedA':14,'RestingA':1,'AnimatingA':9});self.assertEqual(len(away['AwayA']),5)
  rect=lambda f:tuple(f[k]for k in ['left','top','width','height'])
  self.assertEqual(rect(main['GrabbedA'][0]),(73,75,111,146));self.assertEqual(rect(main['RestingA'][0]),(73,107,110,148));self.assertEqual(rect(away['AwayA'][0]),(111,60,34,41))
  self.assertTrue(all(any(v is not None for v in f['indices'])for rows in [*main.values(),*away.values()]for f in rows))
  info=resources['10','1003','1033'][1];self.assertEqual(info[4:36].split(b'\0')[0],b'Sprite_Stol_T1');self.assertEqual(info[36:68].split(b'\0')[0],b'Tall Stool');self.assertEqual(struct.unpack('<II',info[68:76]),(10126,3))
 def test_private_candidate_preserves_every_original_resource(self):
  row=json.loads((ROOT/'tests/petz/fixtures/tall-stool-candidate/inventory.json').read_text())[0];actual=self.resources();self.assertEqual(row['size'],self.path.stat().st_size);self.assertEqual(row['sha256'],hashlib.sha256(self.path.read_bytes()).hexdigest())
  self.assertEqual(len(row['resources']),7);self.assertEqual(sum(r['size']for r in row['resources']),240949)
  for r in row['resources']:
   d,data=actual[r['type'],r['name'],r['language']];self.assertEqual((r['offset'],r['size'],r['sha256']),(self.pe.get_offset_from_rva(d.OffsetToData),d.Size,hashlib.sha256(data).hexdigest()))
if __name__=='__main__':unittest.main()
