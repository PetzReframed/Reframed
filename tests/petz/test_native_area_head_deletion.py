import os,unittest,hashlib,struct
from pathlib import Path
import pefile
PINS=[('Petz 5.exe', 710032, 51, 'fb613ad82240ccdb761f459af7637b5c0b23260d0e1306f1e89a0e7678ea32f2'), ('Petz 5.exe', 840176, 51, '67f1fd4e20c596369566720fdd33308bd3d42bc8e335b02645903e77868b413b'), ('Petz 5.exe', 840240, 51, 'dbb116dc7446bd54b1ce3e634eb6931186781565bf755f217ddcb420e841ee5f'), ('Petz 5.exe', 730784, 51, '9dc7a1845ab6fdc62e86d700bb5f2214190e64c8a238d41b91671aaf84d21646'), ('Petz 5.exe', 730960, 42, 'a62f29509a3f9923ff95dff913f3c05744180f3c6b720adfbf0bc7a0de88ca97'), ('Petz 5.exe', 840480, 5, 'bead1a8b7287a89f8a0d2c76b4608f720a657314d4683edb195f3533decad3e0'), ('Petz 5.exe', 840496, 42, 'd089f5f9d27ae15671622438338ab648f50b531e0bbc5c6bf017b9e9eed213b0'), ('Petz 5.exe', 720544, 51, '8099b6a409f97d3756a75d23ed7c3c0e20d1e059a24c9b71e0f094f4eeaa0715'), ('Petz 5.exe', 728672, 11, '5b371da82d4078eac9ce618ab1e188b49869f6e5dca83475e9d02760945254f8'), ('Resource/Area/Family Room.env', 13552, 53, 'd6451205d3fa140ae6e6ea4a74a6b6fc1713c13aeb9391d67aa2d956cf74196b'), ('Resource/Area/Family Room.env', 13616, 181, '7be962a296b3c425951ed50b379d3334b62791c4f7156148f34d2ee6db9fc112'), ('Resource/Area/Family Room.env', 19408, 11, '56c7be086a42668c7b43cb7d3dec19ceed5e5f0717b2193eb1a51700a4ac411f'), ('Resource/Area/Adoption Center.env', 10064, 53, 'f97f8b82dfc5e61fc129d5205a7bd755d65f391a8d681ac91eb388ea8428e4de'), ('Resource/Area/Adoption Center.env', 10128, 133, '049ce6caf34fa04da919447f81dbc036cd6ab30260e999e5c959e2db622ad4d1'), ('Resource/Area/Editor.env', 46128, 53, 'be1fdc86fb65ac56dfe078c4b198ac91e43cedff26742e83ebc1dd98259f24be'), ('Resource/Area/Editor.env', 105200, 11, '0a073143e299708297f1db27c61ed447a1513f9f70e2a3f727f87aeeced49c7f')]
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class AreaHeadDeletionEvidence(unittest.TestCase):
 def test_complete_deleting_wrappers_and_small_derived_bodies(self):
  root=Path(os.environ['PETZ_GAME_DIR']);modules={}
  for name,rva,size,digest in PINS:
   if name not in modules:modules[name]=pefile.PE(str(root/name))
   self.assertEqual(hashlib.sha256(modules[name].get_data(rva,size)).hexdigest(),digest,(name,hex(rva)))
 def test_derived_imports_are_real_base_destructor_head_destructor_and_global_owner(self):
  root=Path(os.environ['PETZ_GAME_DIR']);p=pefile.PE(str(root/'Petz 5.exe'));exports={s.ordinal:s.address+0x400000 for s in p.DIRECTORY_ENTRY_EXPORT.symbols}
  for name,expected in [('Family Room.env',{0x10006528:0x4afee0,0x10006334:0x4058d0,0x10006344:0x463fe0}),('Adoption Center.env',{0x100054b4:0x4afee0,0x100054b8:0x66aac0,0x10005340:0x4058d0,0x10005354:0x463fe0}),('Editor.env',{0x1001d4bc:0x4058d0,0x1001d1ac:0x463fe0})]:
   module=pefile.PE(str(root/'Resource/Area'/name));imports={s.address:s.ordinal for d in module.DIRECTORY_ENTRY_IMPORT for s in d.imports}
   for address,target in expected.items():self.assertEqual(exports[imports[address]],target)
  for table,target in [(0x5b58fc,0x4ad590),(0x5b7c44,0x4cd1f0),(0x5b5d74,0x4b26a0),(0x5b7b00,0x4cd230),(0x5b5a50,0x4b1e60)]:self.assertEqual(struct.unpack('<I',p.get_data(table+8-0x400000,4))[0],target)

 def test_small_derived_unwind_retires_only_download_base(self):
  root=Path(os.environ['PETZ_GAME_DIR'])/'Resource/Area'
  for name,info,table,handler,iat in [('Family Room.env',0x8328,0x8348,0x5900,0x10006528),('Adoption Center.env',0x68e0,0x6900,0x46a0,0x100054b4)]:
   p=pefile.PE(str(root/name))
   self.assertEqual(struct.unpack('<2I',p.get_data(info+4,8)),(1,0x10000000+table))
   self.assertEqual(struct.unpack('<2I',p.get_data(table,8)),(0xffffffff,0x10000000+handler))
   self.assertEqual(p.get_data(handler,5),bytes.fromhex('8b4df0ff25'))
   self.assertEqual(struct.unpack('<I',p.get_data(handler+5,4))[0],iat)
