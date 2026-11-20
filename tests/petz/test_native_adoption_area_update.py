import os,hashlib,struct,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class AdoptionAreaUpdateEvidence(unittest.TestCase):
 def test_complete_env_update_and_base_dispatch(self):
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Resource/Area/Adoption Center.env'));e=pefile.PE(str(root/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x2dd0,867)).hexdigest(),'d36f435fe1fce4d387d680e8bc51bd6f7ed0711c713e691193dfc9a3690663a0')
  self.assertEqual(struct.unpack('<I',p.get_data(0x5cc8,4))[0],0x10002dd0)
  imports={x.address:x for d in p.DIRECTORY_ENTRY_IMPORT for x in d.imports};exports={x.ordinal:x.address+0x400000 for x in e.DIRECTORY_ENTRY_EXPORT.symbols}
  self.assertEqual(exports[imports[0x10005508].ordinal],0x4addf0)
  self.assertEqual(exports[imports[0x10005504].ordinal],0x490bc0)

 def test_butterfly_predicate_factory_timer_and_live_edge_reads(self):
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Resource/Area/Adoption Center.env'));e=pefile.PE(str(root/'Petz 5.exe'))
  imports={x.address:x for d in p.DIRECTORY_ENTRY_IMPORT for x in d.imports};exports={x.ordinal:x.address+0x400000 for x in e.DIRECTORY_ENTRY_EXPORT.symbols}
  for iat,target in [(0x5500,0x4b6510),(0x54fc,0x5b1554),(0x54f8,0x4c13d0),(0x5340,0x4058d0),(0x54f4,0x463600),(0x53a4,0x4cdec0),(0x54f0,0x49de30),(0x54ec,0x49e130)]:
   self.assertEqual(exports[imports[0x10000000+iat].ordinal],target)
  self.assertEqual(p.get_data(0x8710,27),b'\\Resource\\Toyz\\Flowers.toy\0')
  for rva,expected in [(0x2ed8,'ffd38b8e700c00008b90680300003bca'),(0x2ef6,'81c2600900008996700c0000'),(0x2f0f,'83fa0a'),(0x2fc1,'83f8020f9c442413'),(0x303b,'55683087001068b8840010556a01'),(0x30a4,'ffd38bd881c3ac020000ffd7c1f80299f77b0c'),(0x30bb,'ffd38be881c5ac020000ffd7c1f80299f77d08'),(0x30f5,'8b066a006a018bceff90d80200008b16578d44242455508bceff5238')]:
   self.assertEqual(p.get_data(rva,len(bytes.fromhex(expected))),bytes.fromhex(expected))

 def test_pointer_input_appends_reverse_destruction_and_all_eight_unwind_states(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Area/Adoption Center.env'))
  for rva,digest in [(0x3590,'379a1c0c59526d1a83424c1d693f8faad032c7306e632eda39258c074a4bb362'),(0x3690,'d8461beff1e09f54e935b042304f246456d6ece0b163cbed91071056a2c17cdf'),(0x3450,'40f47736caa952e87b204a81b88f3e87a620c49bb1392e2945f585431c06d058')]:
   self.assertEqual(hashlib.sha256(p.get_data(rva,174)).hexdigest(),digest)
  for rva in [0x3810,0x3830,0x3850]:self.assertEqual(hashlib.sha256(p.get_data(rva,29)).hexdigest(),'0d876e75cb259200011bed284c72ab21bd4b85e668fa0bc3544e4f124dc36a65')
  self.assertEqual(struct.unpack('<7I',p.get_data(0x6960,28)),(0x19930520,8,0x10006980,0,0,0,0))
  self.assertEqual(list(struct.iter_unpack('<iI',p.get_data(0x6980,64))),[(a,0x10000000+b) for a,b in [(-1,0x4700),(0,0x4709),(1,0x4711),(2,0x4719),(-1,0x4721),(-1,0x472a),(5,0x4733),(6,0x473b)]])
  self.assertEqual(hashlib.sha256(p.get_data(0x4700,67)).hexdigest(),'2bec881bc51950bbcc86b0544727e27b8d95216b83c588a0ff520504d441bed4')

 def test_actual_butterfly_inherited_adjective_and_unavailable_slots(self):
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Resource/Toyz/Flowers.toy'));e=pefile.PE(str(root/'Petz 5.exe'))
  imports={x.address:x for d in p.DIRECTORY_ENTRY_IMPORT for x in d.imports};exports={x.ordinal:x.address+0x400000 for x in e.DIRECTORY_ENTRY_EXPORT.symbols}
  for slot,target in [(0x68,0x420c90),(0x18c,0x4206c0),(0x190,0x4206d0)]:
   entry=struct.unpack('<I',p.get_data(0x5580+slot,4))[0];thunk=p.get_data(entry-0x10000000,6);self.assertEqual(thunk[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',thunk[2:])[0]].ordinal],target)
  self.assertEqual(e.get_data(0x206d0,18),bytes.fromhex('8b5424048b442408898491c43a0000c20800'))
