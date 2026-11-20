import hashlib,os,struct,unittest
from pathlib import Path
import pefile
from server.petz.import_assets import load_project_assets
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original executable')
class EnchantedBoxConstructionEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  a=load_project_assets();cls.pe=pefile.PE(data=a.pe(a.resource_root/'Toyz/Enchanted Box.toy').data);cls.exe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
 def test_complete_constructor_and_two_stage_unwind(self):
  for address,length,digest in [(0x1110,387,'a9660c4c79747680febf19d7260ab9ad9bdb1248f9de1a34a6cbd3c7693b7c46'),(0x4f00,49,'a380291b49ff0866f5e4c746f6af5a86883d02f285e048b1bd14719139625ffa')]:self.assertEqual(hashlib.sha256(self.pe.get_data(address,length)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<8I',self.pe.get_data(0x6e10,32)),(0x19930520,2,0x10006e30,0,0,0,0,0))
  self.assertEqual([struct.unpack('<iI',self.pe.get_data(0x6e30+i*8,8))for i in range(2)],[(-1,0x10004f00),(0,0x10004f1e)])
 def test_complete_sprite_factory_switch_and_filmstrip_names(self):
  self.assertEqual(hashlib.sha256(self.pe.get_data(0x3fa0,158)).hexdigest(),'9334cca029ab36a071adc1e73f2172139e85b89cd2ab0a5805afbcefd70709d2')
  self.assertEqual(struct.unpack('<5I',self.pe.get_data(0x4040,20)),(0x10003fbe,0x10003fe3,0x10003fe3,0x10003fe3,0x10004004))
  names=[self.pe.get_data(q-0x10000000,32).split(b'\0')[0]for q in struct.unpack('<5I',self.pe.get_data(0x8148,20))];self.assertEqual(names,[b'Sprite_EBox_A1']+[b'XDownload']*4)
 def test_full_petznew_zero_request_and_native_failure_contract(self):
  self.assertEqual(hashlib.sha256(self.exe.get_data(0x63f60,128)).hexdigest(),'9aee573dd9a2f84ad562f39f94526f699cf049695c07460cfe4822349aa94f3b')
  exports={e.ordinal:e.address+0x400000 for e in self.exe.DIRECTORY_ENTRY_EXPORT.symbols};imports={i.address:exports[i.ordinal]for m in self.pe.DIRECTORY_ENTRY_IMPORT if m.dll==b'*invalid*'for i in m.imports}
  for address,target in {0x10006338:0x463f60,0x1000633c:0x4eb7d0,0x10006330:0x492df0,0x10006334:0x4058d0,0x10006480:0x4635d0,0x10006484:0x463560}.items():self.assertEqual(imports[address],target)
 def test_verified_shared_routes_and_custom_slots_kept_distinct(self):
  exports={e.ordinal:e.address+0x400000 for e in self.exe.DIRECTORY_ENTRY_EXPORT.symbols};imports={i.address:exports[i.ordinal]for m in self.pe.DIRECTORY_ENTRY_IMPORT if m.dll==b'*invalid*'for i in m.imports}
  def resolve(base,slot):
   target=struct.unpack('<I',self.pe.get_data(base+slot,4))[0];code=self.pe.get_data(target-0x10000000,6)
   return imports[struct.unpack('<I',code[2:])[0]]if code[:2]==b'\xff\x25'else target
  self.assertEqual(resolve(0x65a8,0x1b0),0x10001340);self.assertEqual(self.pe.get_data(0x1340,1),b"\xc3")
  for slot,target in {0x20:0x4cfdb0,4:0x4a6e30,0xc:0x4b2670,0x1c:0x4b2670,0x10:0x4b2670,0x28:0x420c10,0x2c:0x4a8040,0x44:0x420840,0x48:0x4207b0,0x4c:0x4a7d00,0x68:0x420c90,0x160:0x420620,0x188:0x492cf0,0x18c:0x4206c0,0x21c:0x420960,0x190:0x4206d0,0x1f4:0x4a6e00,0x208:0x4a83a0,0x228:0x420970,0x22c:0x4209a0,0x2d8:0x4eb890,0x2e8:0x4098f0}.items():self.assertEqual(resolve(0x65a8,slot),target)
  self.assertEqual(struct.unpack('<I',self.pe.get_data(0x68d0,4))[0],0x10001840)
  self.assertEqual(self.pe.get_data(0x1840,32),bytes.fromhex('568bf1ff15a4630010f644240801740a56ff154863001083c4048bc65ec20400'))
  self.assertEqual(imports[0x100063a4],0x434a70)
  self.assertEqual(resolve(0x6574,4),0x4a7500);self.assertEqual(resolve(0x6574,8),0x10001e60);self.assertEqual(resolve(0x6574,0x1c),0x519180);self.assertEqual(resolve(0x6564,4),0x420910);self.assertEqual(resolve(0x6564,8),0x4b3af0)
  for slot,target in {0x40:0x100012a0,0x74:0x10002370,0x1ac:0x10002130,0x1ec:0x100023f0,0x1fc:0x10002310,0x2cc:0x10001860,0x2e0:0x100014d0,0x2e4:0x100018f0}.items():self.assertEqual(resolve(0x65a8,slot),target)
if __name__=='__main__':unittest.main()
