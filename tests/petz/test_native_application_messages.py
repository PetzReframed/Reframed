import os,unittest
from pathlib import Path
from hashlib import sha256
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original EXE required')
class ApplicationMessageEvidence(unittest.TestCase):
 def test_complete_dispatch_and_tables(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for address,size,digest in [(0x47aca0,0x46,"08157df6ca3139a935efed6976137cc85efb6cdd0f2433b0adc21e29dc38af56"),(0x47acf0,0x219,"3d61f097baa281276059add9695934ec3fbc6f848083ebea901d38b3e147e13b"),(5026064,1230,"09c7ec97107fadb9fe0f26b7814f436ebcac2ec3a9273c8883e04b4bdc66917e"),(5024400,22,"1b9f1cc59712ee607ef65429b43b6f0341c8685a9df8ca74deb0fc99f1ec07c0"),(5024432,84,"a015978b5655b434d2a09e59dea3ebfa8d3f96f10eb1d871639c7a99a528c3ac"),(5044032,13,"f83cf753e67a68999e32098a55878b33e43f999a59635b13f08d0d0a08284891"),(4783136,212,"a5246483c609573ec88a8bef1be137eaf2b4ad6275e469933adec7c0d75ffa92"),(5028464,347,"914af980da8c97da4c8f8eb2db86f3884c58a195f3dadd17434edd7047e060c7"),(0x4f21e0,0x214,"990c8f495469a0b2e76617a3dad86988e2a3a318da803f5b3b48d4843ea5dcd8"),(5024528,682,"a6e519e0e4c3137adb030107cb40298e4fee76d684d461d12be0a919b79f7636"),(4952816,22,"47f7f0168dd9eb1ae753d5a2b4fa125c1e0a4a0c91c7126f132de02d52c9328c"),(4782976,40,"6999dae16eb00e071ab086ee309969456a00ebd07b77566ee99e03ee80d286b7"),(5031424,129,"dbcfa0e5179e2634a69c73424ed2fb9f88fa64d1f6abfe4f43d0955d86d7b781"),(4568288,37,"452cfe34bdd315540f0471a793442ce629465e47ae047e1342e98f622cdb9476"),(4787728,23,"a33224d2ec976eb900546c5a4e0d90829b57f7402f3953b57b5635e433916a37"),(0x490590,0x170,'af5cc69bd92e741143c373979e095e273921feb571f5c9d559f2474f41c61aae'),(0x4f1e90,0xf8,'30e094300e106f2df5a83b600435aa4011abcfc99f838285a29ee939b6292d3a'),(0x4429c0,0x1f6,"bae10bdbe544dc0823cb9658e4597e07a9bdb38e39810795cadf85975e2b7570"),(4697008, 237, '8d879e119e23e29df4bb11f647f164f010642607ffb340382ef979b71f005f6d'),(4694944, 113, '81f99698cb79f5c0be839a441a36ab352c099db8aa7f23287a3b309e5385020c'),(4695136, 145, '134d57d4b37c6a62008f9ea65dd56580d4bcb497bea5c73f1c4a570a9cf374de'),(4695536, 684, 'd8151bb5e6bdc93f16b0c75e70d69b8c6ee50a4a49b4c6674997ef1ad80a8e4c'),(4686000, 39, '08edb5dd4ea3ca9d851ca066bd9a333a98ace4fbd827356efc6d91c0c747c730'),(4686048, 22, 'a99803b0a03a7f8f6d8dd76eb20653e49f4151bd8ad98647827fab460381296d'),(4286848, 219, '32fad51ef25370685dcb249151fcdea0e7755ee8c52c523d5743eb82074342b0'),(0x416a60,0x2be,'7341e10a4fd15512a37014a7e18734edee48b8dee0d0240af3ed8f332f4c86ff'),(0x416110,0x86e,'dc43923c489e3fb63c924fa7ddb1f865d9b2c052b2775c3c079944ae7817f770'),(0x43d350,0xd7,'f0cc7a79839a047442473969624de638b8868532868c53525f3b4d0c0a0871cd'),(0x460070,0x59,'6cf5b3c8eabe93f5a31e0d774af19ad40459036d374f0f73b0862f71183fe75e'),(0x43d4f0,0x7e,'e27a5c646cd01b4ceb86c6c19eab4d2ba81d52c54d2aa57c2a7f52aab5ce2b44'),(0x406740,0xf4,'0c8a33b4a2689603f8237aae7b2b7da0a928532318c28ff79e0413140651842c'),(0x407b80,0xca,'d4531ea01788bf3ac8dec87cd8c8f344a8cbf1a7a7aa5f91a2e027b198bea273'),(0x4ce4b0,0x20f,'2dcb717025cedc32afcdf160db9ffdc57eec41965ce8eea81cc76710a6a0ae23'),(0x431370,0x22f,'a6a7e44b5799989ea298edcac577c359dec219be34543f493bc8eb3104c0aaac'),(0x48c830,12,'40b5fa4c45a55271eb5b4c0a0193a67fe74afd6bc286fb49ee0093755f70fced'),(0x403590,0xc05,'0d9a9e251c2458e6aeb49a26c5776d568552eb8328a3d64aad1a8a155ee4a5ae'),(0x404198,0x12c,'48badea2722fe57d6ad011cb9e4275b3ff6f905b29e76221738e78e44b3ae6fa')]:self.assertEqual(sha256(p.get_data(address-0x400000,size)).hexdigest(),digest)

 def test_mouse_sprite_candidate_virtuals(self):
  import struct
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for slot,address,body in [(0x188,0x4cae90,'66b82c01c3'),(0xc,0x4cfdb0,'b001c3'),(0x10,0x4b2670,'32c0c3'),(0x1c,0x4cfdb0,'b001c3'),(0x68,0x420c90,'8a81c8010000c3')]:
   self.assertEqual(struct.unpack('<I',p.get_data(0x5b7124+slot-0x400000,4))[0],address)
   self.assertEqual(p.get_data(address-0x400000,len(bytes.fromhex(body))),bytes.fromhex(body))

 def test_progress_cursor_initial_storage(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(p.get_data(0x641488-0x400000,8),bytes([255])*8)

 def test_repeated_buttons_clear_then_update_before_recapture(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  # Original left/right recovery invokes the same Application update402f30
  # used by WM_TIMER. SetCapture is reached only after that update returns.
  self.assertEqual(p.get_data(0x3d67,25),bytes.fromhex('8bcec6462c00e8bef1ffff8b4d08c6462c0151ff1540755a00'))
  self.assertEqual(p.get_data(0x3dfe,25),bytes.fromhex('8bcec6462d00e827f1ffff8b5508c6462d0152ff1540755a00'))
  imports={i.address:i.name for d in p.DIRECTORY_ENTRY_IMPORT for i in d.imports}
  self.assertEqual(imports[0x5a7540],b'SetCapture')

 def test_mouse_host_once_only_virtual(self):
  import struct
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(struct.unpack('<I',p.get_data(0x5b70f0+0x1c-0x400000,4))[0],0x519180)

 def test_directory_watcher_resume_complete_body_and_setevent_import(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(sha256(p.get_data(0x42d0,32)).hexdigest(),'4939ec69bcad224c1bad133856318e6cb6e0aa4a9495034b2e561a357ce88ac7')
  names={i.address:i.name for d in p.DIRECTORY_ENTRY_IMPORT for i in d.imports}
  self.assertEqual(names[0x5a71f0],b'SetEvent')

 def test_tagged_directory_refresh_returns_through_native_tail_and_acknowledges_live_owner(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  # Tagged2143: compare magic, pass lParam, call41c010, then ordinary zero-return tail.
  self.assertEqual(p.get_data(0x3f7c,29),bytes.fromhex('81fb0000a5840f85daf6ffff8b451450e87f80010083c404e9c2feffff'))
  # Adopted watcher: UpdateAdoptedPets must return before global owner reload/SetEvent.
  self.assertEqual(p.get_data(0x1c032,26),bytes.fromhex('6878ae6300e8d4040000a1e49765008b480451ff15f0715a00c3'))

 def test_no_mouse_wheel_case(self):
  # 403590 compares messages above WM_RBUTTONDBLCLK (0x206) only with 0x30f, 0x311, 0x85e and
  # 0x85f..0x862; WM_MOUSEWHEEL (0x20a) reaches the 403662 DefWindowProcA tail. The port's
  # wheel scrolling of the Case inventory is an addition (native-case-phases.js).
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(p.get_data(0x39bf,30),bytes.fromhex('81ff060200000f87cd0400000f849f04000081ff1f0100000f87f2020000'))
  self.assertEqual(p.get_data(0x3e98,61),bytes.fromhex('81ff620800000f87700200000f848d01000081ff5f0800000f87e30000000f84c000000081ef0f030000745583ef02742081ef4d0500000f858df7ffff'))
  self.assertEqual(p.get_data(0x3662,0x29),bytes.fromhex('8b55148b45108b4d0c528b5508505152ff1528755a008b4df464890d000000005f5e5b8be55dc21000'))
  imports={i.address:i.name for d in p.DIRECTORY_ENTRY_IMPORT for i in d.imports}
  self.assertEqual(imports[0x5a7528],b'DefWindowProcA')
