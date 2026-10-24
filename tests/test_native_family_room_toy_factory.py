import os,unittest,struct
from pathlib import Path
from hashlib import sha256
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original binaries')
class FamilyRoomToyFactoryEvidence(unittest.TestCase):
 def test_six_complete_exports_and_filmstrip_prefix_tables(self):
  root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'));exports={s.ordinal:0x400000+s.address for s in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for name,rva,size,digest,aux,prefix in [('Cuckoo Clock', 5776, 158, '0db2e283d137444d151ee242b11591db6824c4ea54f589e43aa0745d38003a85', 10148, 'Sprite_Cloc_C1'), ('Yellow Picture Frame', 4704, 261, 'eba7d60897e2a17731e1a61aa9f271e2822d0282291005bf4ef16b7f92642713', 9276, 'Sprite_Pict_Y1'), ('White Pillow', 5136, 261, '04bd3a7ff6054008d5df09bc65a7b328f3b45403a53031e05241bc7483b1008d', 9372, 'Sprite_Pill_W1'), ('Wool Scratching Post', 4784, 261, 'da0113e728eed0d53539c9d3080f553d68127f1a3ded4a3a0472722beefff859', 9276, 'Sprite_Post_W1'), ('Blue Pillow', 5136, 261, '04bd3a7ff6054008d5df09bc65a7b328f3b45403a53031e05241bc7483b1008d', 9372, 'Sprite_Pill_B1'), ('Blue Dog Brush', 4848, 261, 'a28bd2d2e36e9b7047007230a19c5b55debfa13216cb45caa62590d5f6e9f984', 9276, 'Sprite_Brus_D1')]:
   pe=pefile.PE(str(root/'Resource/Toyz'/f'{name}.toy'));imports={i.address:i for d in pe.DIRECTORY_ENTRY_IMPORT for i in d.imports}
   self.assertEqual(sha256(pe.get_data(rva,size)).hexdigest(),digest)
   self.assertIn(struct.pack('<I',0x10000000+aux),pe.get_data(rva,size))
   f=next(s.address for s in pe.DIRECTORY_ENTRY_EXPORT.symbols if s.name==b'GetFilmstrip');code=pe.get_data(f,33)
   self.assertEqual(code[:18],bytes.fromhex('8b4c24048b442408508b91080300008b0495'))
   table=struct.unpack_from('<I',code,18)[0]-0x10000000
   values=struct.unpack('<5I',pe.get_data(table,20))
   self.assertEqual([pe.get_data(x-0x10000000,40).split(b'\0')[0].decode('ascii') for x in values],[prefix]+['XDownload']*4)
   self.assertEqual(exports[imports[struct.unpack_from('<I',code,25)[0]].ordinal],0x463e00)
   root_table=0x24a0 if name=='Cuckoo Clock' else 0x24fc if 'Pillow' in name else 0x249c
   for offset,target in [(0x10,0x4b2670),(0x1c,0x4b2670),(0x20,0x4cfdb0),(0x1b0,0x4098f0),(0x18c,0x4206c0),(0x68,0x420c90),(0x188,0x492cf0),(0x190,0x4206d0),(0x1f4,0x4a6e00),(0x1f8,0x4a7f70),(0x1fc,0x4ebdb0),(0x2d8,0x4eb890),(0x2a4,0x4a8c90),(0x28,0x420c10),(0x34,0x48d490),(0x48,0x4207b0),(0x4c,0x4a7d00),(0x21c,0x420960),(0x228,0x420970),(0x1d0,0x420710),(0x1d4,0x420740),(0x1d8,0x420770),(0x220,0x4a86e0),(0x298,0x4a89e0),(0x180,0x4206a0),(0x214,0x420940),(0x260,0x4b2670),(0x264,0x4b2670),(0x27c,0x420b50),(0x26c,0x420b10),(0x270,0x420b30)]:
    thunk=struct.unpack('<I',pe.get_data(root_table+offset,4))[0]-0x10000000
    raw=pe.get_data(thunk,6);self.assertEqual(raw[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',raw[2:])[0]].ordinal],target)
   thunk=struct.unpack('<I',pe.get_data(root_table+0x194,4))[0]-0x10000000
   raw=pe.get_data(thunk,6);self.assertEqual(exports[imports[struct.unpack('<I',raw[2:])[0]].ordinal],0x49f7c0 if name=='Yellow Picture Frame' else 0x405ce0)
   self.assertEqual(exe.get_data(0x206a0,7),bytes.fromhex('8b816c360000c3'))
   self.assertEqual(exe.get_data(0x5ce0,1),b'\xc3')
   self.assertEqual(sha256(exe.get_data(0xa89e0,156)).hexdigest(),'0829cd62c33096051fc3e19e372849f8ef9fe50279eb955e07f9c50ece407997')
   self.assertEqual(exe.get_data(0x1a9590,4),bytes(4))
   self.assertEqual(sha256(exe.get_data(0xa86e0,458)).hexdigest(),'7954cae2f7360f3fbe4a44caacb60054ae7b467fc47a3877058ece4d4563a590')
   self.assertEqual(exe.get_data(0xba5a0,6),bytes.fromhex('a138a36600c3'))
   for offset,target in [(0,0x4a7070),(4,0x4a7500)]:
    thunk=struct.unpack('<I',pe.get_data(root_table-0x34+offset,4))[0]-0x10000000
    raw=pe.get_data(thunk,6);self.assertEqual(exports[imports[struct.unpack('<I',raw[2:])[0]].ordinal],target)
   for table,slot,target in [(root_table-0x34,8,0x10001340 if name=='Cuckoo Clock' else 0x4a03d0 if 'Pillow' in name else 0x4952d0 if name=='Blue Dog Brush' else 0x58bd00),(root_table,0x74,0x10001600 if name=='Cuckoo Clock' else 0x49ff60 if name=='Yellow Picture Frame' else 0x4ac7e0),(root_table,0x50,0x47e770),(root_table,0x120,0x47e700)]:
    address=struct.unpack('<I',pe.get_data(table+slot,4))[0]
    if target>=0x10000000:self.assertEqual(address,target)
    else:
     raw=pe.get_data(address-0x10000000,6);self.assertEqual(exports[imports[struct.unpack('<I',raw[2:])[0]].ordinal],target)
   for offset,target in [(0x198,0x4ebad0),(0x208,0x4a83a0)]:
    thunk=struct.unpack('<I',pe.get_data(root_table+offset,4))[0]-0x10000000;raw=pe.get_data(thunk,6);self.assertEqual(exports[imports[struct.unpack('<I',raw[2:])[0]].ordinal],target)
   if name not in ['Cuckoo Clock','Yellow Picture Frame']:
    thunk=struct.unpack('<I',pe.get_data(root_table+0x19c,4))[0]-0x10000000;raw=pe.get_data(thunk,6);self.assertEqual(exports[imports[struct.unpack('<I',raw[2:])[0]].ordinal],0x4ebb50)
   target=0x4962d0 if name in ['Cuckoo Clock','Yellow Picture Frame'] else 0x4ebe10 if name=='Blue Dog Brush' else 0x4a07b0
   thunk=struct.unpack('<I',pe.get_data(root_table+0x200,4))[0]-0x10000000
   raw=pe.get_data(thunk,6);self.assertEqual(exports[imports[struct.unpack('<I',raw[2:])[0]].ordinal],target)
   for offset,target in [(0x18,0x4c08e0),(0x1c,0x519180)]:
    thunk=struct.unpack('<I',pe.get_data(root_table-0x34+offset,4))[0]-0x10000000
    raw=pe.get_data(thunk,6);self.assertEqual(raw[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',raw[2:])[0]].ordinal],target)

if __name__=='__main__':unittest.main()
