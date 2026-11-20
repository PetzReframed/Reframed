import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class LnzAppearanceSelectionEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_full_bodies_maps_and_raw_loading(self):
  for a,b,h in [(0x4768c0,0x476a03,'9e8ab3431a7544dbf4b087fa83154f42d8a004f37b154ae707486b6066bf0c2b'),(0x476a10,0x476b27,'320845229f1c9a1a933d9aa4d8db4fa38c82f5eb90f4e89a8fa67ff7f2fe2509'),(0x476b30,0x476c12,'7c7cefaf9609917d4bc5d786913235ddbc55a4d1a378f31f2cf5399eca6719ed'),(0x476c20,0x476dea,'a795a57507f28277db9e03a4cdd67bea10aa4ae5d1d51354ed861e4b12a795f8'),(0x477270,0x4772d0,'5a27a22ec016b086f66496e1c61d8ab51577f859aa87e8b99563ecbfbcb9f964'),(0x477340,0x4773d3,'dfb022292c84f1c9674f94de7badd5713cf1ce32d2ef2bf1b87dae99ec0010dd'),(0x4776a0,0x477725,'48834558a65109e1c2d491114101af48c7a1bd827f8553bfaf6f62d63ecdbf11'),(0x4703c0,0x47052c,'bddb45cc432b935b077c4ee7a2708af2abc968f78e2898689d2c8744329244b4'),(0x470530,0x470566,'9454b47db3e1845b6158413b659cedd36b3c8d05d89808a2c9a211f07c9b36a7')]:self.assertEqual(hashlib.sha256(self.read(a,b-a)).hexdigest(),h)
 def test_range_dispatch_tables_and_live_palette_split(self):
  table=struct.unpack('<3I',self.read(0x476bf0,12));mapping=self.read(0x476bfc,22);self.assertEqual([i+1 for i,v in enumerate(mapping)if table[v]!=0x476bd8],[1,3,4,5,6,7,8,9,10,11,21,22])
  table=struct.unpack('<3I',self.read(0x4769e0,12));mapping=self.read(0x4769ec,23);self.assertEqual([i+2 for i,v in enumerate(mapping)if table[v]==0x476934],[12]);self.assertEqual([i+2 for i,v in enumerate(mapping)if table[v]==0x4769b4],[2,19,20,23,24])
  palette=struct.unpack('<93I',self.read(0x5aa528,372));self.assertEqual(palette.index(120),43);self.assertEqual(struct.unpack('<i',self.read(0x6413d8,4))[0],-1)
 def test_capture_and_cleanup_pins(self):
  c={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x476c20,458),0x476c20)}
  for a,v in {0x476cd9:('mov','ecx, dword ptr [esi + 4]'),0x476cdf:('mov','dword ptr [esi], eax'),0x476d59:('mov','dword ptr [esi + 4], edx'),0x476d73:('mov','eax, dword ptr [ebx + 0x70]'),0x476dce:('call','0x470530'),0x476dd9:('call','0x428e40')}.items():self.assertEqual(c[a],v)
  for desc,handler in [(0x5da218,0x5966f0),(0x5da418,0x5969f0)]:
   h=struct.unpack('<8I',self.read(desc,32));self.assertEqual(h[:2],(0x19930520,1));self.assertEqual(struct.unpack('<2I',self.read(h[2],8)),(0xffffffff,handler))

