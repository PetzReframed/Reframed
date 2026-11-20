import os,unittest,struct
from pathlib import Path
from hashlib import sha256
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original executable')
class AlpoDropEvidence(unittest.TestCase):
 def test_complete_base_bodies_and_canonical_slots(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for a,n,h in [(0x4a7bb0,167,'a1249cc319d839edd804e8f5f09cd8c9ff121ca5065ddf36e15dbec10f9b32fa'),(0x4a7890,166,'76de3e32f0b1f6fcdc8e34221d436eebb43034a1b2fc0efc21088b8d6228b805')]:self.assertEqual(sha256(p.get_data(a-0x400000,n)).hexdigest(),h)
  for table in [0x5bad18,0x5ba5c8,0x5b5510,0x5b7e28,0x5b88c0,0x5b92d8,0x5bb3d8,0x5b64c8]:
   self.assertEqual(struct.unpack('<I',p.get_data(table+0x1bc-0x400000,4))[0],0x4a7bb0)
   if table not in [0x5ba5c8,0x5b64c8]:self.assertEqual(struct.unpack('<I',p.get_data(table+0x1a4-0x400000,4))[0],0x4a7890)
  self.assertEqual(p.get_data(0xa5b50,5),bytes.fromhex('33c0c20400'))
  self.assertEqual(struct.unpack('<I',p.get_data(0x1b64c8+0x1a4,4))[0],0x4a5b50)
  # Original null-parent arm dereferences EAX=0; there is no successful fallback.
  self.assertEqual(p.get_data(0xa7c45,9),bytes.fromhex('33c0578bc88b10ff92'))

 def test_family_module_inherited_exclusion_and_acceptance(self):
  root=Path(os.environ['PETZ_GAME_DIR']);e=pefile.PE(str(root/'Petz 5.exe'));exports={x.ordinal:0x400000+x.address for x in e.DIRECTORY_ENTRY_EXPORT.symbols}
  for name,tables in [('Area/Family Room.env',[0x6a14,0x6d80,0x66a0,0x70c4,0x7544]),('Toyz/Cuckoo Clock.toy',[0x24a0]),('Toyz/Yellow Picture Frame.toy',[0x249c]),('Toyz/White Pillow.toy',[0x24fc]),('Toyz/Blue Pillow.toy',[0x24fc]),('Toyz/Wool Scratching Post.toy',[0x249c]),('Toyz/Blue Dog Brush.toy',[0x249c])]:
   p=pefile.PE(str(root/'Resource'/name));imports={x.address:x for d in p.DIRECTORY_ENTRY_IMPORT for x in d.imports}
   for table in tables:
    for slot,target in [(0x1bc,0x4a7bb0),(0x1a4,0x4a0460 if 'Pillow' in name else 0x4a7890)]:
     a=struct.unpack('<I',p.get_data(table+slot,4))[0];thunk=p.get_data(a-0x10000000,6);self.assertEqual(exports[imports[struct.unpack('<I',thunk[2:])[0]].ordinal],target)
 def test_all_breed_inherited_drop_methods(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();audit=NativeBreedStartupValuesTests();count=0
  for row,p,_ in audit.modules():
   imports={x.address:x.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for x in d.imports}
   for slot,target in [(0x1bc,0x4a7bb0),(0x1a4,0x4a7890)]:
    a=struct.unpack('<I',p.get_data(row['vtableRva']+slot,4))[0];code=p.get_data(a-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],target)
   count+=1
  self.assertEqual(count,32)
 def test_static_vase_lid_inherits_exclusion_and_acceptance(self):
  # Sprite_StaticVaseLid (EXE root 5c53f0) and Arabia.env's subclass (root 474c, RealGoToArea 100012e0):
  # a pet carrying a toy over a lid asks its +1bc and +1a4 (scene soak, Arabia).
  root=Path(os.environ['PETZ_GAME_DIR']);e=pefile.PE(str(root/'Petz 5.exe'));exports={x.ordinal:0x400000+x.address for x in e.DIRECTORY_ENTRY_EXPORT.symbols}
  for slot,target in [(0x1bc,0x4a7bb0),(0x1a4,0x4a7890)]:
   self.assertEqual(struct.unpack('<I',e.get_data(0x5c53f0+slot-0x400000,4))[0],target)
  p=pefile.PE(str(root/'Resource'/'Area/Arabia.env'));imports={x.address:x for d in p.DIRECTORY_ENTRY_IMPORT for x in d.imports}
  for slot,target in [(0x1bc,0x4a7bb0),(0x1a4,0x4a7890)]:
   a=struct.unpack('<I',p.get_data(0x474c+slot,4))[0];thunk=p.get_data(a-0x10000000,6);self.assertEqual(thunk[:2],bytes.fromhex('ff25'));self.assertEqual(exports[imports[struct.unpack('<I',thunk[2:])[0]].ordinal],target)
 def test_kitchen_window_and_sink_inherit_exclusion_and_acceptance(self):
  # Kitchen Sprite_Window (root 56b0) and Sprite_Sink (root 5a2c): a pet carrying a toy past them asks +1bc and +1a4.
  root=Path(os.environ['PETZ_GAME_DIR']);e=pefile.PE(str(root/'Petz 5.exe'));exports={x.ordinal:0x400000+x.address for x in e.DIRECTORY_ENTRY_EXPORT.symbols}
  p=pefile.PE(str(root/'Resource'/'Area/Kitchen.env'));imports={x.address:x for d in p.DIRECTORY_ENTRY_IMPORT for x in d.imports}
  for table in (0x56b0,0x5a2c):
   for slot,target in [(0x1bc,0x4a7bb0),(0x1a4,0x4a7890)]:
    a=struct.unpack('<I',p.get_data(table+slot,4))[0];thunk=p.get_data(a-0x10000000,6);self.assertEqual(thunk[:2],bytes.fromhex('ff25'));self.assertEqual(exports[imports[struct.unpack('<I',thunk[2:])[0]].ordinal],target)

 def test_circus_prop_pump_wagon_drop_tables(self):
  root=Path(os.environ['PETZ_GAME_DIR']);e=pefile.PE(str(root/'Petz 5.exe'));exports={x.ordinal:0x400000+x.address for x in e.DIRECTORY_ENTRY_EXPORT.symbols}
  p=pefile.PE(str(root/'Resource/Area/Circus.env'));imports={x.address:x for d in p.DIRECTORY_ENTRY_IMPORT for x in d.imports}
  for table in (0x6994,0x7054,0x6d0c,0x6650):
   for slot in (0x1bc,0x1a4):
    value=struct.unpack('<I',p.get_data(table+slot,4))[0]
    if table==0x6650 and slot==0x1a4:self.assertEqual(value,0x10001780);continue
    thunk=p.get_data(value-0x10000000,6);self.assertEqual(thunk[:2],bytes.fromhex('ff25'))
    self.assertEqual(exports[imports[struct.unpack('<I',thunk[2:])[0]].ordinal],0x4a7bb0 if slot==0x1bc else 0x4a7890)
