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
