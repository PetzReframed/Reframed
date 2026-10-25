import os, unittest, struct
from pathlib import Path
from hashlib import sha256
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original EXE required')
class ApplicationInterfaceDestructionEvidence(unittest.TestCase):
 def test_complete_destructor_menu_clear_vector_and_native_unwind(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:p.get_data(a-0x400000,n)
  for a,n,digest in [(0x406840,0xd4,'522fee32b9efea9f902bd8a282f31870efeb78a4a185e5018b741fa896c2002c'),(0x409bd0,0x48,'e5bf233b7cb2b54cab61f6d462fb076ea1846060de3fbe8d5ff7e4ed845b5dd5'),(0x594850,0x15,'057fa5296630bcf3c4e2a59e381801213f14a53e10ab3333f83a7f9cde110818'),(0x408c90,0x11c,'3d67ba735ccfb268de32dfdbb96db718964b75ba641cfbfeda5d841ce0afeea2')]:self.assertEqual(sha256(read(a,n)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<III',read(0x5d7c50,12)),(0x19930520,1,0x5d7c70))
  self.assertEqual(struct.unpack('<iI',read(0x5d7c70,8)),(-1,0x594850))
  names={i.address:i.name for d in p.DIRECTORY_ENTRY_IMPORT for i in d.imports}
  self.assertEqual(names[0x5a70bc],b'DeleteObject');self.assertEqual(names[0x5a745c],b'GetMenuItemInfoA');self.assertEqual(names[0x5a757c],b'DestroyMenu')
