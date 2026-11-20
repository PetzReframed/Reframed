import os,unittest,hashlib,struct
from pathlib import Path
import pefile
PINS=[(46608, 1552, '7415122a21b1670d6722383390291118c2e8583a711323731edcb69649416040'), (48160, 404, 'db4b5c86b0fffb6138ba76118cb076c05b1501a49c983e626b3bff892a7bca47'), (46192, 158, 'e0c88059d3894857c9c90b20868d359cc7791167dc0c4a9962ec8db1425c0564'), (101696, 78, '3e30e8cf2ca3494bb468b68c9cf0881a62ef05150e66de8514f3fd3a2e651917'), (101568, 57, '3f3f71871c71c41d85e9f6f66006c4c68735d0a713d5a2853fb80e470e8520a1'), (104832, 29, '6445c16c6b2d9fb562259feba3f49209abe3aabd010c1f82aac143b42763fdca'), (4432, 74, '9c5d190d86249b670427047948b4597c22b3c47b0766438c112816bb52805284'), (17552, 74, '9c5d190d86249b670427047948b4597c22b3c47b0766438c112816bb52805284'), (46352, 235, '3cbbb1eb59fc35bd0c7c947f3601e52731334abb430006f6227ff34c57dc08d2'), (112144, 734, 'fa419771c6b645390945efc92c0c4cb70b092143e5bd0f0375e3df45254394ae'), (139408, 400, '7ea0f20d8ffc1b38430e3babb222273c862f302b587f894103314b6e0bb18095'), (17968, 32, 'a3ca9b44bcb02ae3b3e07d009cadcedf6c06ccff50b510fbdbeeae9414ba7c3c')]
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class EditorAreaDestructionEvidence(unittest.TestCase):
 def setUp(self):
  self.root=Path(os.environ['PETZ_GAME_DIR']);self.p=pefile.PE(str(self.root/'Resource/Area/Editor.env'))
 def test_complete_destructor_release_switch_helpers_and_unwind_handlers(self):
  for rva,size,digest in PINS:self.assertEqual(hashlib.sha256(self.p.get_data(rva,size)).hexdigest(),digest,hex(rva))
 def test_all_46_unwind_states_and_pointer_vector_category_order(self):
  p=self.p
  self.assertEqual(struct.unpack('<3I',p.get_data(0x22090,12)),(0x19930520,46,0x100220b0))
  entries=struct.unpack('<92I',p.get_data(0x220b0,46*8))
  self.assertEqual(list(entries[::2]),[0xffffffff,*range(41),1,42,43,44])
  self.assertEqual(entries[1],0x1001b610)
  self.assertEqual(p.get_data(0xbda4,16),bytes([0,1,7,7,7,7,7,7,7,7,2,3,4,5,7,6]))
  self.assertEqual(struct.unpack('<8I',p.get_data(0xbd84,32)),tuple(0x10000000+x for x in [0xbd03,0xbcaa,0xbca2,0xbc9a,0xbcba,0xbcc2,0xbcb2,0xbd03]))
  for rva in [0x19410,0x19420,0x19430,0x19440,0x19470,0x19480,0x185e0,0x18650]:self.assertEqual(p.get_data(rva,3),b'\xc2\x08\x00')
 def test_base_memory_option_and_free_imports(self):
  exe=pefile.PE(str(self.root/'Petz 5.exe'));exports={s.ordinal:s.address+0x400000 for s in exe.DIRECTORY_ENTRY_EXPORT.symbols};imports={s.address:s for d in self.p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
  for iat,target in [(0x1001d6b8,0x4afee0),(0x1001d5a0,0x441a60),(0x1001d6c4,0x6658d0),(0x1001d6d8,0x477ab0),(0x1001d1ac,0x463fe0)]:self.assertEqual(exports[imports[iat].ordinal],target)
  self.assertEqual(imports[0x1001d024].name,b'GlobalFree')
