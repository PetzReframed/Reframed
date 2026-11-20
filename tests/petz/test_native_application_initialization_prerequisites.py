import os,unittest
from pathlib import Path
from hashlib import sha256
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original EXE required')
class ApplicationPrerequisiteEvidence(unittest.TestCase):
 def test_full_bodies_and_window_imports(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for address,size,digest in [(0x405ff0,328,'87ff16c4e3af33cdb9bf3ef4734cc94b4985892194e65af6c2ef61af69ad49ee'),(0x479140,0x91,'961951d9d3cbb23dac90140dd3af1f8d1d5bfd5cd5fe205a1e216de33f03fd08'),(0x402570,1518,'9db25a9be63112d0b89f43de92cb76f1c0313fdf977f64ed37196ab74ff57aaa'),(0x402390, 148, '59d1c332090e47bfbd01c0961ef3d1a26887ec2b3d2acebb4e9c9466f862ece3'), (4218256, 238, '9f5c02c4876dbdc7f8a32f31df41defe9fcaf49ea603ad50a21e79aa8d259055'), (4218656, 197, '3f55c463391fed5b561afc43f65eb1c2fcd1d8adf4f7812a72ba7d1eb1433f13')]:self.assertEqual(sha256(p.get_data(address-0x400000,size)).hexdigest(),digest)
  imports={s.address:s.name for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
  for address,name in [(0x5a7488,b'LoadIconA'),(0x5a7500,b'LoadCursorA'),(0x5a7504,b'RegisterClassA'),(0x5a7508,b'CreateWindowExA'),(0x5a735c,b'atol'),(0x5a761c,b'PostQuitMessage')]:self.assertEqual(imports[address],name)
  self.assertEqual(p.get_data(0x23accc,80).split(b'\0')[0],b'Petz 5 Shell Window Class by PF.Magic')
  self.assertEqual(p.get_data(0x23b024,4),b'/sp\0')

 def test_readiness_publishes_native_save_gate_before_refresh_but_returns_after_it(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  # Application.fieldc=2; GetShlGlobals; mark=0; Shell.flag2c=1;
  # FixUpVersionIIPetz(0); discard mark; only then return true and retire frame.
  self.assertEqual(p.get_data(0x2b28,27),bytes.fromhex('c7460c02000000e8bc58070053c6402c01e8c2830d0083c404b001'))
  self.assertEqual(p.get_data(0x2b43,27),bytes.fromhex('8b8c24840400005f5e5d5b64890d0000000081c480040000c21000'))

 def test_species_menu_and_display_failure_load_strings_from_current_shell_module(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  # Run Mode != Both: GetPetzString(0x1c01, buffer,50), then ModifyMenuA
  # by command0x4e46. Display acquisition failure uses the same helper/512.
  for address,hexbytes in [
   (0x402863,'83b87802000002745b8d4c244c6a325168011c0000e8d3f00300'),
   (0x4028b5,'68464e00005368464e000052ff1594755a00'),
   (0x4028d7,'68000200005068b8200000e869f00300'),
   (0x441950,'8b44240c8b4c24088b542404505152e88c6a03008b801805000050ff1524755a00c3')]:
   expected=bytes.fromhex(hexbytes)
   self.assertEqual(p.get_data(address-0x400000,len(expected)),expected,hex(address))
  imports={s.address:s.name for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
  self.assertEqual(imports[0x5a7524],b'LoadStringA')
  self.assertEqual(imports[0x5a7594],b'ModifyMenuA')
