import os,hashlib,struct,unittest
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original installation required')
class EnchantedBoxDrawingEvidence(unittest.TestCase):
 def test_three_complete_bodies_and_root_bindings(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource/Toyz/Enchanted Box.toy'));d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32)
  for a,n,digest,slot in [(0x12a0,150,'140e71de5f18fe9b7d55356fff72fa2e27b0e07e88ecf84982e71e964e7594db',0x40),(0x1860,140,'6cfeff6d5289c8e3a2f53fac8672b16bbf1697a831b68458d6cc3916888aa0f1',0x2cc),(0x2370,125,'0e3f3d7f4a88364023e692d2c9c07208322ba30707c4e1c0ead11c2d1ab2b199',0x74)]:
   raw=p.get_data(a,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),digest);rows=list(d.disasm(raw,0x10000000+a));self.assertEqual(rows[-1].address+rows[-1].size,0x10000000+a+n);self.assertEqual(rows[-1].mnemonic,'ret');self.assertEqual(struct.unpack('<I',p.get_data(0x65a8+slot,4))[0],0x10000000+a)
  self.assertEqual(p.get_data(0x869c,6),b'AwayA\0')
 def test_inherited_more_away_complete_body_helpers_and_import(self):
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Resource/Toyz/Enchanted Box.toy'));e=pefile.PE(str(root/'Petz 5.exe'));d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32)
  for a,n,digest in [(0x4ebc20,300,'daac7afad77cbf9d6aa792327ec8bb30c8314517bf49a3d30848d87911fe05ce'),(0x42ae80,32,'ef850fe747d4988a9c25ce9696cb42512d3d49e3649534ac3881a170065cbe00'),(0x42c510,51,'80ccfdb20087dd68fcedfb0cb0737bd8a8f0692e414d779296c6aa7f41ba9c87')]:
   raw=e.get_data(a-0x400000,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),digest);rows=list(d.disasm(raw,a));self.assertEqual(rows[-1].address+rows[-1].size,a+n);self.assertEqual(rows[-1].mnemonic,'ret')
  self.assertEqual(struct.unpack('<I',p.get_data(0x65a8+0x2d0,4))[0],0x100048e6);self.assertEqual(p.get_data(0x48e6,6),bytes.fromhex('ff258c600010'))
  imp=next(i for entry in p.DIRECTORY_ENTRY_IMPORT for i in entry.imports if i.address==0x1000608c)
  exported=next(i for i in e.DIRECTORY_ENTRY_EXPORT.symbols if i.ordinal==imp.ordinal)
  self.assertEqual(exported.address+0x400000,0x4ebc20)

 def test_inherited_drawing_completion_bindings(self):
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Resource/Toyz/Enchanted Box.toy'));e=pefile.PE(str(root/'Petz 5.exe'));exports={x.ordinal:x.address+0x400000 for x in e.DIRECTORY_ENTRY_EXPORT.symbols};imports={i.address:exports.get(i.ordinal) for entry in p.DIRECTORY_ENTRY_IMPORT for i in entry.imports}
  for slot,expected in [(0x50,0x47e770),(0x120,0x47e700)]:
   target=struct.unpack('<I',p.get_data(0x65a8+slot,4))[0];raw=p.get_data(target-0x10000000,6);self.assertEqual(raw[:2],b'\xff\x25');self.assertEqual(imports[struct.unpack('<I',raw[2:])[0]],expected)

 def test_inherited_physics_table_bindings(self):
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Resource/Toyz/Enchanted Box.toy'));e=pefile.PE(str(root/'Petz 5.exe'));exports={x.ordinal:x.address+0x400000 for x in e.DIRECTORY_ENTRY_EXPORT.symbols};imports={i.address:exports.get(i.ordinal) for entry in p.DIRECTORY_ENTRY_IMPORT for i in entry.imports}
  for slot,expected in [(0x28,4328464),(0x18c,4327104),(0x30,4328480),(0x27c,4328272),(0x2c0,4889280),(0x2bc,4887552),(0x2c,4882496),(0x1b4,4880704)]:
   target=struct.unpack('<I',p.get_data(0x65a8+slot,4))[0];raw=p.get_data(target-0x10000000,6);self.assertEqual(raw[:2],b'\xff\x25');self.assertEqual(imports[struct.unpack('<I',raw[2:])[0]],expected)

 def test_nursery_prop_collision_inheritance_bindings(self):
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Resource/Area/Nursery.env'));e=pefile.PE(str(root/'Petz 5.exe'));exports={x.ordinal:x.address+0x400000 for x in e.DIRECTORY_ENTRY_EXPORT.symbols};imports={i.address:exports.get(i.ordinal) for entry in p.DIRECTORY_ENTRY_IMPORT for i in entry.imports}
  for base in [0x4650,0x49c4]:
   for slot,expected in [(0x28,0x420c10),(0x18c,0x4206c0),(0x30,0x420c20),(0x27c,0x420b50),(0x2c0,0x4a9ac0),(0x2bc,0x4a9400),(0x2c,0x4a8040),(0x1b4,0x4a7940)]:
    target=struct.unpack('<I',p.get_data(base+slot,4))[0];raw=p.get_data(target-0x10000000,6);self.assertEqual(raw[:2],b'\xff\x25');self.assertEqual(imports[struct.unpack('<I',raw[2:])[0]],expected)

 def test_box_shared_update_bindings_exclude_custom_overrides(self):
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Resource/Toyz/Enchanted Box.toy'));e=pefile.PE(str(root/'Petz 5.exe'));exports={x.ordinal:x.address+0x400000 for x in e.DIRECTORY_ENTRY_EXPORT.symbols};imports={i.address:exports.get(i.ordinal) for entry in p.DIRECTORY_ENTRY_IMPORT for i in entry.imports}
  for slot,expected in [(0x28,0x420c10),(0x34,0x48d490),(0x38,0x4a80a0),(0x48,0x4207b0),(0x4c,0x4a7d00),(0x21c,0x420960),(0x228,0x420970),(0x1d0,0x420710),(0x1d4,0x420740),(0x1d8,0x420770),(0x1f8,0x4a7f70),(0x18c,0x4206c0),(0x208,0x4a83a0),(0x220,0x4a86e0),(0x298,0x4a89e0),(0x180,0x4206a0),(0x194,0x405ce0),(0x1a0,0x4a7780)]:
   target=struct.unpack('<I',p.get_data(0x65a8+slot,4))[0];raw=p.get_data(target-0x10000000,6);self.assertEqual(raw[:2],b'\xff\x25');self.assertEqual(imports[struct.unpack('<I',raw[2:])[0]],expected)
