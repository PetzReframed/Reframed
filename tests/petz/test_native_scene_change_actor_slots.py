import os,struct,unittest
from pathlib import Path
import pefile
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class SceneChangeActorSlots(unittest.TestCase):
 def test_canonical_toy_weather_background_hart_unavailable_and_species(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  exports={x.ordinal:x.address+0x400000 for x in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for table in [0x5bb3d8,0x5bad18,0x5bd990,0x5bd63c,0x5bcc40,0x5bcf94,0x5b0e28,0x5ac3e8]:
   for slot,target in [(0x10,0x4b2670),(0x68,0x420c90)]:self.assertEqual(struct.unpack('<I',exe.get_data(table+slot-0x400000,4))[0],target)
  for path,tables in [('Toyz/Milk Bottle.toy',[0x24dc]),('Toyz/Bone.toy',[0x24cc]),('Toyz/Yarn Ball.toy',[0x34a0]),('Toyz/Rubber Star Ball.toy',[0x249c]),('Area/Adoption Center.env',[0x59a8,0x5638])]:
   module=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource'/path));base=module.OPTIONAL_HEADER.ImageBase
   imports={symbol.address:symbol for entry in module.DIRECTORY_ENTRY_IMPORT for symbol in entry.imports}
   for table in tables:
    for slot,target in [(0x10,0x4b2670),(0x68,0x420c90)]:
     address=struct.unpack('<I',module.get_data(table+slot,4))[0];thunk=module.get_data(address-base,6);self.assertEqual(thunk[:2],b'\xff\x25');symbol=imports[struct.unpack('<I',thunk[2:])[0]];self.assertEqual(exports[symbol.ordinal],target)
