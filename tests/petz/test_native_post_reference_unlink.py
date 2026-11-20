"""Original post head slots are XDLink detach/attach, not releasing smart pointers."""
import hashlib
import os
from pathlib import Path
import struct
import unittest
import pefile

class PostReferenceUnlink(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.root=Path(os.environ.get('PETZ_GAME_DIR',r'D:\Others\Petz 5'))
  if not (cls.root/'Petz 5.exe').is_file():raise unittest.SkipTest('Original game required')
  cls.exe=pefile.PE(str(cls.root/'Petz 5.exe'))
 def test_original_post_head_imports_and_adjusted_destructor(self):
  exports={s.ordinal:0x400000+s.address for s in self.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for name in ['Wool','Burlap']:
   with self.subTest(name=name):
    pe=pefile.PE(str(self.root/'Resource/Toyz'/f'{name} Scratching Post.toy'))
    imports={s.address:exports.get(s.ordinal) for d in pe.DIRECTORY_ENTRY_IMPORT for s in d.imports}
    for slot,target in [(0,0x4032e0),(4,0x403300)]:
     address=struct.unpack('<I',pe.get_data(0x2448+slot,4))[0]
     thunk=pe.get_data(address-0x10000000,6)
     self.assertEqual(thunk[:2],b'\xff\x25')
     self.assertEqual(imports[struct.unpack('<I',thunk[2:])[0]],target)
    address=struct.unpack('<I',pe.get_data(0x2450,4))[0]
    self.assertEqual(pe.get_data(address-0x10000000,6),bytes.fromhex('81e9683c0000'))
 def test_detach_has_only_link_fields_and_no_release_call(self):
  self.assertEqual(hashlib.sha256(self.exe.get_data(0x32e0,0x1d)).hexdigest(),'fb0f16407240880561b6be5b48c65d505a28663c18018d59c087de056a0c6889')

if __name__=='__main__':unittest.main()
