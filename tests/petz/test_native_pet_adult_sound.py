import os,unittest,struct,hashlib
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class AdultSoundEvidence(unittest.TestCase):
 def test_full_body_and_constants(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(0x17e2a0,267)).hexdigest(),'002597a4de4d4929853bb4f022f9aa844d3e4a5c948cd9298b7fe80c8f8c1b3d')
  self.assertEqual(p.get_data(0xdb210,6),bytes.fromhex('b80c000000c3'))
  self.assertEqual(struct.unpack('<d',p.get_data(0x1a9600,8))[0],100.0)

 def test_all32_callback_targets(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();a=NativeBreedStartupValuesTests()
  for row,p,_ in a.modules():
   imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports};target=struct.unpack('<I',p.get_data(row['vtableRva']+0x8e4,4))[0];code=p.get_data(target-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(a.exports[imports[struct.unpack('<I',code[2:])[0]]][1],0x57e2a0)
