import os,struct,unittest
from pathlib import Path
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original game required')
class BoxSharedAlpoBodiesEvidence(unittest.TestCase):
 def test_enchanted_and_haunted_box_roots_import_the_shared_alpo_bodies(self):
  import pefile
  game=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(game/'Petz 5.exe'),fast_load=True);exe.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY['IMAGE_DIRECTORY_ENTRY_EXPORT']])
  exports={e.ordinal:e.address+0x400000 for e in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  # Slot -> EXE body: GetAdjValue (pickup attachment), GetSpeed (target motion), IsBasketLike (chase filter),
  # GetGrabable, GetIsPetz and the rest of the pickup and script attachment shared class bodies.
  expected={0x18c:0x4206c0,0x27c:0x420b50,0x240:0x4b2670,0x214:0x420940,0x10:0x4b2670,0x1c:0x4b2670,0x26c:0x420b10,0x270:0x420b30,0xfc:0x47f200,0x104:0x47f3a0,0x220:0x4a86e0,0x280:0x420b60,0x288:0x420b80,0x2b0:0x4cfdc0,0x28:0x420c10,0x48:0x4207b0,0x3c:0x4a8180,0x10c:0x47f510,0x44:0x420840}
  for name,root in (('Enchanted Box.toy',0x65a8),('Haunted Box.toy',0x696c)):
   p=pefile.PE(str(game/'Resource'/'Toyz'/name));base=p.OPTIONAL_HEADER.ImageBase
   # The import DLL name is non-ASCII (pefile reports *invalid*); it is the Petz 5 executable.
   imports={i.address-base:i.ordinal for d in p.DIRECTORY_ENTRY_IMPORT if d.dll==b'*invalid*' for i in d.imports}
   for slot,body in expected.items():
    thunk=struct.unpack('<I',p.get_data(root+slot,4))[0]-base;code=p.get_data(thunk,6);self.assertEqual(code[:2],b'\xff\x25',(name,hex(slot)))
    self.assertEqual(exports[imports[struct.unpack('<I',code[2:6])[0]-base]],body,(name,hex(slot)))
 def test_box_set_used_is_a_bare_ret_4(self):
  import pefile
  for name,root,body in (('Enchanted Box.toy',0x65a8,0x2300),('Haunted Box.toy',0x696c,0x2860)):
   p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource'/'Toyz'/name));base=p.OPTIONAL_HEADER.ImageBase
   self.assertEqual(struct.unpack('<I',p.get_data(root+0x274,4))[0]-base,body,name);self.assertEqual(p.get_data(body,3),bytes.fromhex('c20400'),name)
 def test_cursor_sprite_keeps_the_alpo_bodies_the_pickup_attachment_reads(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();p=NativeBreedStartupValuesTests.exe
  read=lambda a,n:p.get_data(a-0x400000,n)
  for slot,body in {0x18c:0x4206c0,0x214:0x420940,0x10:0x4b2670,0x1c:0x4b2670,0x26c:0x420b10,0x270:0x420b30,0xfc:0x47f200,0x104:0x47f3a0,0x220:0x4a86e0,0x280:0x420b60,0x288:0x420b80,0x2b0:0x4cfdc0}.items():
   self.assertEqual(struct.unpack('<I',read(0x5b64c8+slot,4))[0],body,hex(slot))
