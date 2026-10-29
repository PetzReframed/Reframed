import hashlib,os,struct,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Original EXE requires PETZ_GAME_DIR')
class NativeCasePetPopupTests(unittest.TestCase):
 def test_full_body_helpers_imports_and_original_formats(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab');p=pefile.PE(data=raw);read=lambda a,n:p.get_data(a-0x400000,n)
  for a,n,h in [(0x4c9720,509,'4116c7013a0b727d8fda7f002f25911721698cc34410bd5eebd6096d6e6757e0'),(0x4d70a0,70,'20b050c9bcd7ebf130909f78d715b061b9104c634d833affb036e52414cfd5e1'),(0x4e3420,907,'0008ab2a439532fed1db2bdc5c457fa32a5510b4f39c9cf62358687a54f6b2f4'),(0x4db140,93,'7660b9b84ecd6fd2adde357a02e1594b6c05005d12f8b60c6e47e1243f1e08e6'),(0x441950,34,'032919c2f3e1e7e976045a0977723e3416793f44f0771a4a567cd95294e9d717'),(0x46d940,3,'19d200194d49b34530548575f37a1bb4203ee60f18d42f0084e86b7a8c899faa')]:self.assertEqual(hashlib.sha256(read(a,n)).hexdigest(),h)
  self.assertEqual(struct.unpack('<I',read(0x5ba5c8+0x2d8,4))[0],0x4e3420)
  imports={x.address:x.name for lib in p.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
  self.assertEqual([imports[a] for a in [0x5a757c,0x5a74a4,0x5a749c,0x5a7554,0x5a7324,0x5a7524]],[b'DestroyMenu',b'CreatePopupMenu',b'InsertMenuItemA',b'ClientToScreen',b'sprintf',b'LoadStringA'])
  strings={}
  for t in p.DIRECTORY_ENTRY_RESOURCE.entries:
   if t.id!=6:continue
   for row in t.directory.entries:
    x=row.directory.entries[0].data.struct;b=p.get_data(x.OffsetToData,x.Size);at=0
    for i in range(16):
     n=struct.unpack_from('<H',b,at)[0];at+=2;strings[(row.id-1)*16+i]=b[at:at+n*2].decode('utf-16le');at+=n*2
  self.assertEqual([strings[i] for i in [0x1b5f,0x1b59,0x1c05]],[' and child','%s the %s','Mixed Breed'])
  self.assertEqual(read(0x4db360,7),bytes.fromhex('8a81b2bb0500c3'))
  #Signed WORD menu ID, retained info sex after threshold call, live menu reload.
  self.assertEqual(read(0x4e3613,4),bytes.fromhex('0fbf0429'))
  self.assertEqual(read(0x4e368a,6),bytes.fromhex('8a96b0bb0500'))
  self.assertEqual(read(0x4e372e,6),bytes.fromhex('8bb85c070000'))
 def test_mixed_breed_label_cache_is_original_zero_initialized_static_storage(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));rva=0x66a9a8-0x400000
  section=next(s for s in p.sections if s.VirtualAddress<=rva<s.VirtualAddress+s.Misc_VirtualSize)
  # Loader zero-fill, outside the file-backed .data bytes; LoadString capacity 50.
  self.assertGreaterEqual(rva,section.VirtualAddress+section.SizeOfRawData)
  self.assertLessEqual(rva+50,section.VirtualAddress+section.Misc_VirtualSize)
  self.assertEqual(p.get_data(0x4db17a-0x400000,5),bytes.fromhex('a0a8a96600'))
  self.assertEqual(p.get_data(0x4db183-0x400000,12),bytes.fromhex('6a3268a8a9660068051c0000'))
  self.assertEqual(p.get_data(0x4db197-0x400000,6),bytes.fromhex('b8a8a96600c3'))
