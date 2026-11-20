import hashlib,os,struct,unittest,json,re
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativeSpriteBoundaryTests(unittest.TestCase):
 def test_full_bodies_deleting_slot_and_native_unwind(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab');pe=pefile.PE(data=raw);read=lambda a,n:pe.get_data(a-0x400000,n)
  for a,n,d in [(0x4c6cc0,123,'de5a50b2f052523425e49c98b4feb429320a181c8db5471104b482377604125f'),(0x4c6b50,142,'447feb7ce6c0d81c46615adc84a4d1acc58ba1efc44ad0acefc7246fd82e34f4'),(0x4c6be0,29,'40e6dfd2354ed6619ea2cf35484dbff69573017b68b65f2de4726c7f8ffd977c'),(0x4c6c00,173,'b14aee6137bbd026919054d0ff7dd44780670981d39961887510fb87ab25d771'),(0x4a7cd0,44,'537df14a1a80dbd9b083e07c8fa5ee50551ceef386ebfa9353e8d775a036a036'),(0x599ee0,18,'85b3428b57b6ddc402c8843d19016627785e22ef58a905297edb6d8e4450f590'),(0x599f00,26,'aa64a2d94fb314c827f7f67e37008cc343b97e8daa260db104502107821af436')]:self.assertEqual(hashlib.sha256(read(a,n)).hexdigest(),d)
  self.assertEqual(struct.unpack('<I',read(0x5b6ffc+8,4))[0],0x4c6be0)
 def test_all_registered_breed_boundary_notifications_are_inherited_noop(self):
  root=Path(os.environ['PETZ_GAME_DIR']);raw=(root/'Petz 5.exe').read_bytes()
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  exe=pefile.PE(data=raw);exports={e.ordinal:e for e in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  target=exports[4036];self.assertEqual(target.name,b'?FixLedgeMove@AlpoSprite@@UAEXABVLedge@@@Z');self.assertEqual(target.address,0xad580)
  self.assertEqual(exe.get_data(target.address,3),bytes.fromhex('c20400'))
  for table in (0x5b7e28,0x5b88c0,0x5b92d8):
   self.assertEqual(struct.unpack('<I',exe.get_data(table+0x1e8-0x400000,4))[0],0x4ad580)
  # Original SetRect calls this slot with the boundary after reading the live
  # occupant vector; it does not notify through a Pet-specific substitute.
  self.assertEqual(exe.get_data(0xc6d13,20),bytes.fromhex('8b4f1c8b4c190c85c974098b1157ff92e8010000'))
  source=(Path(__file__).resolve().parents[2]/'web/petz/native-breed-startup-values.js').read_text(encoding='utf-8')
  rows=[json.loads(value) for value in re.findall(r'^\s*(\{"name":.*\})[,]?$',source,re.M)]
  self.assertEqual(len(rows),32)
  for row in rows:
   with self.subTest(breed=row['name']):
    path=root/'Resource'/('Catz' if row['name'].endswith('.cat') else 'Dogz')/row['name'];raw=path.read_bytes()
    self.assertEqual(hashlib.sha256(raw).hexdigest(),row['sha256']);pe=pefile.PE(data=raw);base=pe.OPTIONAL_HEADER.ImageBase
    address=struct.unpack('<I',pe.get_data(row['vtableRva']+0x1e8,4))[0];code=pe.get_data(address-base,6)
    self.assertEqual(code[:2],bytes.fromhex('ff25'))
    imports={i.address:i for d in pe.DIRECTORY_ENTRY_IMPORT for i in d.imports}
    self.assertEqual(imports[struct.unpack('<I',code[2:])[0]].ordinal,4036)
