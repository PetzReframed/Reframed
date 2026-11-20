import os,unittest,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeGoalTargetClassQueriesTests(unittest.TestCase):
 def test_complete_original_sink_basket_case_bodies_and_owned_tables(self):
  root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'));read=lambda a,n:exe.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256((root/'Petz 5.exe').read_bytes()).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  self.assertEqual(read(0x4cfdb0,3),bytes.fromhex('b001c3'));self.assertEqual(read(0x4b2670,3),bytes.fromhex('32c0c3'))
  for table,expected in [(0x5abcd0,0x4cfdb0),(0x5ba5c8,0x4b2670)]:
   self.assertEqual(struct.unpack('<I',read(table+0x240,4))[0],expected)
   self.assertEqual(struct.unpack('<I',read(table+0x1e4,4))[0],0x4b2670)
  exports={e.ordinal:0x400000+e.address for e in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for filename,digest,table,col,typename in [
   ('Area/Kitchen.env','809e31bd1088d43b273eb05dd6be84c4f171544735530b17c5867d728ba0b6e2',0x5a2c,0x6778,b'.?AVSprite_Sink@@\0'),
   ('Toyz/Wicker Basket.toy','75107ff500c637bf03c7632e656cdd8af6ec2d633fed4e17f90b676028e74b9b',0x24ac,0x29a0,b'.?AVSprite_Bask_X1@@\0')]:
   raw=(root/'Resource'/filename).read_bytes();self.assertEqual(hashlib.sha256(raw).hexdigest(),digest);pe=pefile.PE(data=raw);base=pe.OPTIONAL_HEADER.ImageBase;r=lambda a,n:pe.get_data(a,n)
   self.assertEqual(struct.unpack('<I',r(table-4,4))[0],base+col)
   self.assertEqual(struct.unpack('<I',r(col+4,4))[0],0)
   td=struct.unpack('<I',r(col+12,4))[0]-base;self.assertEqual(r(td+8,len(typename)),typename)
   imports={i.address:i for d in pe.DIRECTORY_ENTRY_IMPORT for i in d.imports}
   def target(slot):
    address=struct.unpack('<I',r(table+slot,4))[0];code=r(address-base,6)
    if code[:2]==b'\xff\x25':
     imported=imports[struct.unpack('<I',code[2:])[0]];return exports[imported.ordinal]
    return address
   if filename.startswith('Area/'):
    self.assertEqual(target(0x1e4),base+0x1b60);self.assertEqual(r(0x1b60,7),bytes.fromhex('8a81623c0000c3'));self.assertEqual(target(0x240),0x4b2670)
   else:
    self.assertEqual(target(0x1e4),0x4b2670);self.assertEqual(target(0x240),0x4cfdb0)
 def test_kitchen_window_open_byte_query(self):
  # Kitchen Sprite_Window (root 56b0, the class native-kitchen-props.js builds): +1e4 10001210 reads its
  # open byte 3c60; +240 imports AlpoSprite's false 4b2670. A cat on the counter (On-ledge state) asks it.
  root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'));exports={e.ordinal:0x400000+e.address for e in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  raw=(root/'Resource'/'Area/Kitchen.env').read_bytes();self.assertEqual(hashlib.sha256(raw).hexdigest(),'809e31bd1088d43b273eb05dd6be84c4f171544735530b17c5867d728ba0b6e2')
  pe=pefile.PE(data=raw);base=pe.OPTIONAL_HEADER.ImageBase;r=lambda a,n:pe.get_data(a,n);imports={i.address:i for d in pe.DIRECTORY_ENTRY_IMPORT for i in d.imports}
  slot=lambda t,s:struct.unpack('<I',r(t+s,4))[0]
  self.assertEqual(slot(0x56b0,0x1e4),base+0x1210);self.assertEqual(r(0x1210,7),bytes.fromhex('8a81603c0000c3'))
  code=r(slot(0x56b0,0x240)-base,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]].ordinal],0x4b2670)
 def test_kitchen_cabinet_inherits_false_queries(self):
  # Sprite_Cabn: the EXE table 5ba224 and the Kitchen's subclass root 61c0 both answer +1e4 and +240
  # with AlpoSprite's false 4b2670 (a cat on the counter asks a cabinet's +1e4).
  root=Path(os.environ['PETZ_GAME_DIR']);exe=pefile.PE(str(root/'Petz 5.exe'));exports={e.ordinal:0x400000+e.address for e in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for slot in (0x1e4,0x240):self.assertEqual(struct.unpack('<I',exe.get_data(0x5ba224+slot-0x400000,4))[0],0x4b2670)
  pe=pefile.PE(str(root/'Resource'/'Area/Kitchen.env'));base=pe.OPTIONAL_HEADER.ImageBase;imports={i.address:i for d in pe.DIRECTORY_ENTRY_IMPORT for i in d.imports}
  col=struct.unpack('<I',pe.get_data(0x61c0-4,4))[0]-base;td=struct.unpack('<I',pe.get_data(col+12,4))[0]-base;self.assertEqual(pe.get_data(td+8,18),b'.?AVSprite_Cabn@@\0')
  for slot in (0x1e4,0x240):
   code=pe.get_data(struct.unpack('<I',pe.get_data(0x61c0+slot,4))[0]-base,6);self.assertEqual(code[:2],bytes.fromhex('ff25'));self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]].ordinal],0x4b2670)

 def test_circus_wagon_shelves_inherits_inactive_query(self):
  # State48 asks the canonical WagonShelves +1e4: imported AlpoSprite::GetActive,
  # not a module-specific field reader. Resolve the exact thunk and ordinal.
  root=Path(os.environ['PETZ_GAME_DIR']);path=root/'Resource/Area/Circus.env';raw=path.read_bytes()
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'3e38b03c3bc5c99e71a8027bbc93da3d1759b0eeafd5387427b52cfdcd632768')
  pe=pefile.PE(data=raw);base=pe.OPTIONAL_HEADER.ImageBase
  self.assertEqual(struct.unpack('<I',pe.get_data(0x664c,4))[0],base+0x7670)
  self.assertEqual(struct.unpack('<I',pe.get_data(0x7670+12,4))[0],base+0x9608)
  typename=b'.?AVSprite_WagonShelves@@\0';self.assertEqual(pe.get_data(0x9608+8,len(typename)),typename)
  self.assertEqual(pe.get_data(0x6650+0x1e4,4),bytes.fromhex('ce500010'))
  self.assertEqual(pe.get_data(0x50ce,6),bytes.fromhex('ff255c610010'))
  imports={i.address:i for d in pe.DIRECTORY_ENTRY_IMPORT for i in d.imports}
  imported=imports[base+0x615c];self.assertEqual(imported.ordinal,4105)
  exe_path=root/'Petz 5.exe';self.assertEqual(hashlib.sha256(exe_path.read_bytes()).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  exe=pefile.PE(str(exe_path));exports={e.ordinal:e for e in exe.DIRECTORY_ENTRY_EXPORT.symbols};target=exports[imported.ordinal]
  self.assertEqual(target.name,b'?GetActive@AlpoSprite@@UBE_NXZ');self.assertEqual(target.address,0xb2670)
  self.assertEqual(exe.get_data(target.address,3),bytes.fromhex('32c0c3'))
