"""Original obstacle course (MG_ObstacleCourse, type 1, the AsianTemple monkey's mini-game) bodies, tables and rules."""
import hashlib,os,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
ROOT=Path(__file__).resolve().parents[2]
CHILDREN={ # root, Host, sound member, head, vbtable, Host vbtable, allocation, head offset
 'monkey':(0x5c0cf8,0x5c0cc4,0x5c0cb4,0x5c0ca4,0x5c0fdc,0x5c0fd4,0x3c6c,0x3c60),'button':(0x5c1060,0x5c102c,0x5c101c,0x5c100c,0x5c1348,0x5c1340,0x3c8c,0x3c80),
 'selector':(0x5c13a8,0x5c1374,0x5c1364,0x5c1354,0x5c1694,0x5c168c,0x3ca4,0x3c98),'bridge':(0x5bf8d8,0x5bf8a4,0x5bf894,0x5bf884,0x5bfbbc,0x5bfbb4,0x3cc4,0x3cb8),
 'table':(0x5c1a88,0x5c1a54,0x5c1a44,0x5c1a34,0x5c1d6c,0x5c1d64,0x3ca4,0x3c98),'hoop':(0x5c1718,0x5c16e4,0x5c16d4,0x5c16c4,0x5c1a04,0x5c19fc,0x3c7c,0x3c70),
 'slalom':(0x5c2134,0x5c2100,0x5c20f0,0x5c20e0,0x5c2418,0x5c2410,0x3ccc,0x3cc0),'pole':(0x5c1df0,0x5c1dbc,0x5c1dac,0x5c1d9c,0x5c20d4,0x5c20cc,0x3c7c,0x3c70)}
# Constructor, deleting wrapper, destructor and Init by child (the hoop's Init is its +2e0).
BODIES={'monkey':(0x5848a0,0x584970,0x5849a0,0x5849e0),'button':(0x584d50,0x584e60,0x584e90,0x584ed0),'selector':(0x5851f0,0x585310,0x585340,0x585460),
 'bridge':(0x582d30,0x582e40,0x582e70,0x582f10),'table':(0x585e00,0x585f20,0x585f50,0x585fe0),'hoop':(0x5858a0,0x585990,0x5859c0,0x585a60),
 'slalom':(0x5868b0,0x5869d0,0x586a00,0x586aa0),'pole':(0x5865e0,0x5866d0,0x586700,0x586740)}
# Root slots other than AlpoSprite's (the deleting wrapper at +0 aside); the next slot ends each table.
SLOTS={'monkey':{0x74:0x584b40,0x188:0x584210,0x2d8:0x5849e0},'button':{0x74:0x585620,0x188:0x584e40,0x2d8:0x584ed0,0x2dc:0x584e50},
 'selector':{0x74:0x585620,0x188:0x584210,0x2d8:0x585460,0x2dc:0x5853e0,0x2e0:0x585440},'bridge':{0x74:0x4ac7e0,0x188:0x584210,0x2d8:0x582f10},
 'table':{0x74:0x4ac7e0,0x188:0x584210,0x2d8:0x585fe0},'hoop':{0x74:0x4ac7e0,0x188:0x584210,0x2d8:0x585bb0,0x2dc:0x585b90,0x2e0:0x585a60},
 'slalom':{0x74:0x4cfdc0,0x188:0x584210,0x2d8:0x586aa0},'pole':{0x74:0x4ac7e0,0x188:0x584210,0x2d8:0x586740}}
# Host +0 RunClicks and +8 RunUpdate (5885a0 and 588590 jump to AlpoSprite's).
HOSTS={'monkey':(0x5885a0,0x584b20),'button':(0x585080,0x5851c0),'selector':(0x585650,0x5856d0),'bridge':(0x5885a0,0x583230),'table':(0x5885a0,0x586290),
 'hoop':(0x5885a0,0x585b60),'slalom':(0x5885a0,0x586e90),'pole':(0x5885a0,0x588590)}
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class ObstacleCourseEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw);cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def data(self,a,n):return self.pe.get_data(a-0x400000,n)
 def asm(self,a,n):return [f'{i.mnemonic} {i.op_str}'for i in self.md.disasm(self.data(a,n),a)]
 def dwords(self,a,n):return struct.unpack(f'<{n}I',self.data(a,n*4))
 def text(self,a):return self.data(a,64).split(b'\0')[0].decode('ascii')
 def test_complete_bodies(self):
  # The game (58fef0 with its six-entry jump table), the eight ported children, the Host thunks and MiniGame::Update.
  for address,size,digest in [
   (0x58fae0,246,'f2a118605bd3ac89b918fe7dfdf2570d96134c881cd00e9bb6be627a188208b4'),
   (0x58fbe0,41,'c9f95805c671de2c583e6ac591a313e2408afe21fe6a568bbb353191a628e9d2'),
   (0x58fc10,250,'1309f59669ace1bb8ba7b5990fc18b638b7e000b3129114d76d4669e9faecc41'),
   (0x58fd10,252,'c5cb9ea08d8d9fff6cf4053e6006a255584e20df1eb7f422614279403c4abd0a'),
   (0x58fe10,197,'aa72133437d84a69974c7521de3401e41ec01da2022227cbc50c9ee7c57c8b3a'),
   (0x58fef0,628,'06cac90076a0165a58ccd27886324db2957cfc4f958a4825810ffd69a5990374'),
   (0x590170,135,'8ee2eac529b708b9e482086d87d94c6fb0b01f4fc66c8a49d4c254cd9775ea7f'),
   (0x590200,49,'230a051c763237166b3f09800c1434cef26ca48fa505bf1efa6b5962a1d1ef22'),
   (0x590240,26,'71f7bf381bcf9a62616b88be6f29c4154c0dc011b5fec82046d2c1976301ca55'),
   (0x590260,38,'392b4cd2857ebd8f798b888101e87eb0422831bd5d7dac1c82ee302b1b715770'),
   (0x590290,254,'d6144fae16a053b9f2d3d71b90a48986900f560c19b6d9ee991618cc9a28ece3'),
   (0x590390,149,'85ddb8f24e7dcfb30877b0805286bf25f9d8d22d5e5350647b8dbfb3d796e6ab'),
   (0x590430,320,'6e6a1d6ece63a2cbf6e40c3dace94da716a44874ab404f5aa6d675cde2672a98'),
   (0x590570,18,'2a6b0e1e3967199127cdc3d9b2b81dcc09820b48bc5e02d8c9cbdb2317b2290a'),
   (0x590590,105,'270b3b3ceef3df30be7487474f4d7569e47293be23525f900e8be406f4b3b364'),
   (0x590600,79,'21019d40137f88da17fd2bcd621501c4003dfce693855da63a484ac55dab4589'),
   (0x590650,311,'bb2ae7b733cff1d8ee3daede92675682e55918952c9434616b68fe7dce294249'),
   (0x590790,267,'d098922227ca6588992e7b682c617237e400d3ca19a1637ae07b4333ba05134c'),
   (0x5848a0,195,'2438a5c992ff68e40a67286f26c7840473d738af6d83287ee6c1070edd75ee20'),
   (0x584970,41,'ea8ab08a1960408e6a5ea7282c7d6f4cfed0f107f35a8fa6135e1c6d6b3f5f02'),
   (0x5849a0,51,'078ff40e815f868ec1423547ef66dd51a86f99401bdad6708f0e522aa58ee351'),
   (0x5849e0,305,'e76e0ede6b79da556734d4d2a9c195c648827798b78ff232135ea58afd2e954d'),
   (0x584b20,30,'cc5df3dc94af149b937b5c973c114c1cb969d7741efec3f231702131d72730f6'),
   (0x584b40,76,'26e1b1e0b47b3d2781171e0f74de811b278781268b9ad8c7a61b99101cd1aa53'),
   (0x584b90,83,'55b28b43e28260ccb35ba2ae36540ee3f8ef86a054b1be0b062268c21880eced'),
   (0x584bf0,83,'96eddd9303bb83e26484c5c9993b8ffd8f3e1b01f926670b70fc73191df4baa7'),
   (0x584d50,240,'7089cf22757ecd94918c8d796e0618a73ce96889e564d080baece60fce2e31e9'),
   (0x584e40,5,'5be0d3b93d5cd2fca023b5e47f8e38d0079409b178511202e714f4bbf8ee7c21'),
   (0x584e50,13,'cda7a29536f40d710234ed51c61a5656f53de5ce51ba87425d2ac1d0ac69b559'),
   (0x584e60,41,'d3f41998867d376c0a047d4a3b3de1f07dd72252b370c6bea201c4e4e8adb187'),
   (0x584e90,51,'6e96cd2fd31544a78f738916a927b5509bfd33fd4ccb98edf55e7481984b25c2'),
   (0x584ed0,418,'21f9999e16ae700ceba09abb62da7f7faeeca41b1bdefa09394cad22095b1fda'),
   (0x585080,314,'3c4b164666db6e6caa25adfa0ae973f0f6918e5b6a09b3a944727a925eb1b0b8'),
   (0x5851c0,47,'a4fcea32c84f0b23ea120c18b6ba18afb91afaad7a4afc0f04dcd4c84329dce4'),
   (0x5851f0,283,'9c8d290fd908cabd21fcbfc25761c355ca5d75cda4ef988d060ef2d1b9ecaf08'),
   (0x585310,41,'5ad13727a1f7dcf47361ca44e007394ebdca644b02b04a41d8084a9515cabc8e'),
   (0x585340,153,'f04779be9a79529f991d6e08937a5fbebe007907f4414c05d3684025cbaf6f80'),
   (0x5853e0,93,'e904a25acaf7da5b4245f8af475aac781bafa3ab8c1bbe3774ff202d0605e02e'),
   (0x585440,25,'7ed26d047e22e4b5c8484efb73386634da51a3a73f314bd49e001c9847affbce'),
   (0x585460,445,'0cc28b4c3ce50f2f962b4023f41c0673c0057772ab8db23073f2a654e8f0a376'),
   (0x585620,38,'aa86a6fefe848e02f5cbad3283bc8cf434045ed42ca52802e4dc3a1e70a7b9f9'),
   (0x585650,114,'3659abefb0af5c524f79d4b0870cd72c2758181b654bfdb066a498d3c1e9dd88'),
   (0x5856d0,170,'a381bdef0fff3e8b34f8648d06adc459acdc700ea2117428a45632f6aa8ea19e'),
   (0x582d30,261,'251982c62efb1606b49e32b2aee6744caf742cdd52edbf55a3b0cc8a7dd54747'),
   (0x582e40,41,'2fd27b2e3c977d8e283193c85e8ce0769c7a8b115ddfaef041accee4fb9c9fb9'),
   (0x582e70,146,'60911983e4cdc5829cc3e670fb4fe1b8d3f3504e01579b2ee3b824cfcc9379d6'),
   (0x582f10,791,'a912e60274c594461f3cb5dd93288e5adb1b293703050c4f436bca083752214a'),
   (0x583230,475,'0b38d863eb69fa1e80b9225988476a8bdf1555808e78dd8c5cf300c5f8241c86'),
   (0x583410,24,'9b8052bf59756db65dd518a691616ec0f42ba9c33c0d0059d54954a2309e36a9'),
   (0x5858a0,232,'32d47059dcf1c93c573ff9cded96b479e37e6b40060c4e6a91f178a27fc84348'),
   (0x585990,41,'dd98e83317e11df525f0533c51824b0c072df68e454a62122f77b157b57accfd'),
   (0x5859c0,146,'d58794c75111958b3e3216d2a18c1be77f69560ec16548e877dc49b459aa447e'),
   (0x585a60,252,'6b2b211b1c62a2dce4a7cad6db904e4942465dbbf6a3f3ea3d142396574e992d'),
   (0x585b60,44,'b40f87d1161bbb739b05834e2dbbc2bc3c91e39421f628397e1f8000ab19d09f'),
   (0x585b90,19,'955e50934ec234240f82116a4739927adfbf339fa0c751d43d330283af520731'),
   (0x585bb0,331,'abafb9ce4a01c4ba47be8f327cc1fea0dbeede1d935ed108457c042b26d42acc'),
   (0x585e00,276,'979199f7ad620969528041a89044cea21340a56d478b889f09906781f64ae11e'),
   (0x585f20,41,'1bcdf336b44d871facadff621ac1b7bfb9ab14e469eee6bc5050301d5c736fac'),
   (0x585f50,136,'5ab1b987869666f0b7e5db75dc5e228aa7f36302b7d19bd239c1be2c2a991c1a'),
   (0x585fe0,675,'3dde0f9176e7a05ba868b2dcdabfb8b52494481eeae31e86863b31c21f556203'),
   (0x586290,578,'34f9482c546ea2df2aae8a33d9454120b2110f20fe8ba052a5da1cb5b128489b'),
   (0x5865e0,226,'02f611b09c6c965944ace3abb4ddc5bce59f4d032118e8ed29adc590503ab4fb'),
   (0x5866d0,41,'385c0f692075fbbdfaf8ffccf0fc02e541048d71d4eb1a250a6e9a3601e3a987'),
   (0x586700,51,'daab6cd4e31d83c6ce9a04c501440839a54de98b709e53c222c62afd7fc53ecf'),
   (0x586740,368,'e084b1400ee8e2c2f970ea972b871c907cc0fc1d770478ef26b4aa201fef0d4f'),
   (0x5868b0,280,'e230703d3a5cd67a4aa29c37c88c0b55c6b08693b4ad4d520ebc4bc18e328a03'),
   (0x5869d0,41,'07b918870efd1e1180539a6d23b9f2c0fe5a5deeae13b54e7d70bed697d64d4a'),
   (0x586a00,159,'bf047d351b6cc1f4f81f2f22d1c729d67140470ffd6012db1c10151ce103c8e5'),
   (0x586aa0,465,'8ce095c44e3eed6111711fa1c1f020c0547b4e954a69e5edf0ede1b225bf9488'),
   (0x586c80,288,'588523e2dc26146f12aa9f0569e9b0e799463e9b36959b41c3763e80321e7e8b'),
   (0x586da0,228,'038cbdd54b1e512ae875eddae8667ed027dad2252f021a74b9e9594923dba5f2'),
   (0x586e90,271,'9ed5cacd6ee6f341280ddfeeff8b05985cca3f8cf0680f5fee53442b58341487'),
   (0x5885a0,5,'264612847382881bd951a07d54c7687284c6d02d6192a824be0696ac5b8738fd'),
   (0x588590,5,'379ba0e9cc2f526c9e1bde015d1038e51b5f8de77ae2c273446ba22c5b905ac1'),
   (0x593c30,91,'86cf183890eb0683ec8c79d3c8700c85fc02e57db899d537543c81778448930d'),
  ]:
   self.assertEqual(hashlib.sha256(self.data(address,size)).hexdigest(),digest,hex(address))
 def test_factory_game_and_child_tables(self):
  start=self.asm(0x593400,328);self.assertIn('push 0x42ac',start);self.assertIn('call 0x58fae0',start)
  root=0x5c7d20
  slots={0:0x58fbe0,0x74:0x4ac7e0,0x188:0x584210,0x2a4:0x593cc0,0x2d8:0x590390,0x2dc:0x590430,0x2e0:0x405ce0,0x2e4:0x590570,0x2e8:0x590590,0x2ec:0x590600,0x2f0:0x590650,0x2f4:0x590790,0x2f8:0x405ce0,0x2fc:0x4098f0,0x300:0x58fe10,0x304:0x593b50,0x308:0x593b70,0x30c:0x58fd10,0x318:0x590290,0x31c:0x590260,0x320:0x405ce0,0x324:0x593c30}
  for slot,address in slots.items():self.assertEqual(self.dwords(root+slot,1)[0],address,hex(slot))
  self.assertFalse(0x401000<=self.dwords(root+0x328,1)[0]<0x5a0000)
  self.assertEqual(self.dwords(0x5c7cec,1)[0],0x4a7070);self.assertEqual(self.dwords(0x5c7cec+8,1)[0],0x4a7670)
  self.assertEqual(self.dwords(0x5c8050,2),(0xfffffed0,0x4170));self.assertEqual(self.dwords(0x5c8048,2),(0xfffffffc,0xe6c))
  ctor=' | '.join(self.asm(0x58fae0,246))
  for token in['0x5c7d20','0x5c7cec','0x5c7cdc','0x5c7ccc','0x5c8050','0x5c8048','0x42a0','call 0x5935a0']:self.assertIn(token,ctor)
  for kind,(root,host,member,head,vb,hostVb,size,headOffset) in CHILDREN.items():
   ctor,wrapper,_,_=BODIES[kind]
   self.assertEqual(self.dwords(root,1)[0],wrapper,kind)
   for slot,address in SLOTS[kind].items():self.assertEqual(self.dwords(root+slot,1)[0],address,(kind,hex(slot)))
   self.assertFalse(0x401000<=self.dwords(root+max(SLOTS[kind])+4,1)[0]<0x5a0000,kind)
   self.assertEqual(self.dwords(host,3),(HOSTS[kind][0],0x4a7500,HOSTS[kind][1]),kind)
   self.assertEqual(self.dwords(vb,2),(0xfffffed0,headOffset-0x130),kind);self.assertEqual(self.dwords(hostVb,2),(0xfffffffc,headOffset-0x3434),kind)
   body=' | '.join(self.asm(ctor,300))
   for token in[hex(root),hex(host),hex(member),hex(head),hex(vb),hex(hostVb),hex(headOffset)]:self.assertIn(token,body,kind)
  self.assertEqual(self.asm(0x5885a0,5),['jmp 0x4a7070']);self.assertEqual(self.asm(0x588590,5),['jmp 0x4a7670']);self.assertEqual(self.asm(0x4cfdc0,3),['ret 0x10'])
  self.assertEqual(self.asm(0x584e40,5),['mov ax, 0xd4','ret '])
  init=self.asm(0x58fd10,252)
  for row in['call 0x593850','push 0x3ca4','call 0x5851f0','push 0x3c6c','call 0x5848a0','mov dword ptr [esi + 0x4280], eax','mov dword ptr [esi + 0x4284], eax']:self.assertIn(row,init)
  self.assertEqual(init.count('push 0xfa0'),2)
  self.assertIn('push 0x3c8c',self.asm(0x585460,445));self.assertIn('push 0x3c7c',self.asm(0x586aa0,465))
 def test_states_sounds_and_statistics(self):
  # +300 events 0..5: 0x1f, 0x21, 0xa, 0x28, 0x20, 2, each at volume 100.
  body=self.asm(0x58fe10,197)
  for sound in['push 0x1f','push 0x21','push 0xa','push 0x28','push 0x20','push 2']:self.assertIn(sound,body)
  self.assertEqual(body.count('push 0x64'),6)
  start=self.asm(0x590290,254)
  for row in['call 0x41b990','inc dword ptr [eax + 0x5bc48]','mov dword ptr [esi + 0x3c6c], ebx','call dword ptr [edx + 0x30c]','mov eax, dword ptr [esi + 0x3c64]']:self.assertIn(row,start)
  zero=' | '.join(self.asm(0x590390,149))
  for token in['0x4295','0x4294','0x4284','push 0 | mov ecx, esi | call dword ptr [eax + 0x300]','0x3c6c], 1']:self.assertIn(token,zero)
  one=self.asm(0x590430,320)
  for row in['call dword ptr [eax + 0x2dc]','call 0x41b990','cmp dword ptr [esp + 0xc], 1','cmp dword ptr [esi + 0x3c6c], 7','push 3','call 0x584b90','mov dword ptr [esi + 0x3c6c], 7']:self.assertIn(row,one)
  self.assertEqual(self.asm(0x590570,18),['mov byte ptr [ecx + 0x4296], 0','mov dword ptr [ecx + 0x3c6c], 4','ret '])
  four=' | '.join(self.asm(0x590590,105))
  for token in['dword ptr [esi + 0x4298] | cmp eax, 4 | jl','call 0x584bf0','0x4296], 1','0x3c6c], 6']:self.assertIn(token,four)
  five=' | '.join(self.asm(0x590600,79))
  for token in['call 0x584bf0','0x4296], 1','0x3c6c], 3']:self.assertIn(token,five)
  win=self.asm(0x590650,311)
  for row in['mov byte ptr [esi + 0x427c], 1','cmp byte ptr [edx + 0x3c60], bl','push 4','call dword ptr [eax + 0x300]','call dword ptr [edx + 0x308]','inc dword ptr [eax + 0x5bc44]','call dword ptr [eax + 0x31c]']:self.assertIn(row,win)
  lose=self.asm(0x590790,267);self.assertIn('call dword ptr [edx + 0x31c]',lose);self.assertNotIn('call dword ptr [edx + 0x308]',lose);self.assertNotIn('0x5bc4',' '.join(lose))
  self.assertEqual([r for r in self.asm(0x590260,38) if r.startswith('call')],['call dword ptr [edx + 0x2d8]','call 0x593570'])
  self.assertNotIn('0x3c68',' '.join(self.asm(0x590260,38))) # unlike 5910d0, +3c68 is left alone
 def test_choice_pass_and_fail(self):
  # 58fef0: only states 1, 3 and 4; 0 bridge (3cc4, 582d30), 1 slalom (3ccc, 5868b0), 2 table (3ca4, 585e00), 3 hoop (3c7c,
  # 5858a0, Init +2e0), 4 Sprite_Jump (583980), 5 Sprite_LongJump (584470); GetNewSessionID(1000); state 3.
  choose=self.asm(0x58fef0,628)
  for row in['cmp eax, 3','cmp eax, 4','cmp eax, 1','cmp eax, 5','push 0x3cc4','call 0x582d30','push 0x3ccc','call 0x5868b0','push 0x3ca4','call 0x585e00','push 0x3c7c','call 0x5858a0','call dword ptr [edi + 0x2e0]','call 0x583980','call 0x584470','call dword ptr [edi + 0x2d8]','push 0x3e8','mov dword ptr [esi + 0x3c6c], 3','ret 4']:self.assertIn(row,choose)
  passed=self.asm(0x590170,135)
  for row in['call dword ptr [eax + 0x2e0]','inc edx','mov dword ptr [esi + 0x4298], edx','push 1','call dword ptr [eax + 0x300]','mov dword ptr [esi + 0x3c6c], 5','ret 4']:self.assertIn(row,passed)
  failed=self.asm(0x590200,49)
  for row in['cmp dword ptr [esi + 0x3c6c], 7','call 0x584b90','push 3','mov dword ptr [esi + 0x3c6c], 7','ret 4']:self.assertIn(row,failed)
  self.assertIn('mov al, 1',self.asm(0x590240,26))
  # Four buttons only: the selector's count and its Init loop, and the tables of four art files and groups.
  self.assertIn('mov dword ptr [esi + 0x3c74], 4',self.asm(0x5851f0,283));self.assertIn('cmp edi, 4',self.asm(0x585460,445))
  self.assertEqual([self.text(p) for p in self.dwords(0x654cd0,4)],['OC_BridgeButton.spr','OC_Poles_Button.spr','OC_Table_Button.spr','OC_Hoop_Button.spr'])
  self.assertEqual([self.text(p) for p in self.dwords(0x654ce0,4)],['bridgestill','polesstill','stoptablestill','hoopstill'])
 def test_child_rules(self):
  button=self.asm(0x585080,314)
  for row in['call 0x4a7070','mov al, byte ptr [esi + 0x848]','mov al, byte ptr [0x66b938]','cmp eax, 0x3b','sub eax, 0x3c','mov byte ptr [0x66b938], 1','mov cl, byte ptr [eax + 0x2da]','cmp word ptr [esi + 0x3c8c], ax','call 0x590240','call 0x58fef0','call dword ptr [edi + 0x48]']:self.assertIn(row,button)
  self.assertNotIn('mov cl, byte ptr [eax + 0x2db]',button) # any frame with the button down counts as a press
  quit=self.asm(0x585650,114)
  for row in['cmp ecx, 8','cmp ecx, 0x4b','cmp eax, 0xa','cmp eax, 0x64','call 0x590200']:self.assertIn(row,quit)
  visible=self.asm(0x5853e0,93);self.assertIn('sete al',visible);self.assertIn('mov al, byte ptr [edi + ebp + 0x3c90]',visible)
  self.assertEqual(self.asm(0x585440,25)[:3],['mov eax, dword ptr [esp + 4]','push 1','mov byte ptr [eax + ecx + 0x3c90], 1'])
  bridge=self.asm(0x582f10,791)
  for row in['mov eax, 0x200','sar edx, 1','mov edx, 0x1f4','call 0x4c6b50','call 0x4c6cc0','call 0x4ae2e0','lea ebp, [edi - 0xc8]','sar eax, 2','mov dword ptr [esi + 0x3cb4], ecx']:self.assertIn(row,bridge)
  update=self.asm(0x583230,475)
  for row in['cmp eax, 1','mov dword ptr [esi + 0x884], ebx','mov eax, dword ptr [ecx + 0x367c]','call dword ptr [edx + 0x34]','mov byte ptr [esi + ebp + 0x840], 1','call 0x590170','call 0x590200']:self.assertIn(row,update)
  for body in(self.asm(0x582e70,146),self.asm(0x585f50,136)):self.assertIn('call 0x4ae3c0',body);self.assertNotIn('call 0x463fe0',body) # the ledge is removed, not deleted
  table=self.asm(0x585fe0,675)
  for row in['mov ecx, 0x15e','mov eax, 0x1c2','call 0x4c6b50','call 0x4ae2e0','mov dword ptr [esi + 0x3c6c], ecx']:self.assertIn(row,table)
  wait=self.asm(0x586290,578)
  for row in['cmp dword ptr [esp + 0xc], 1','call 0x590200','mov ecx, dword ptr [eax + 0x367c]','cmp eax, 0xf','shl eax, 2','call 0x590170','mov byte ptr [esi + 0x864], 1']:self.assertIn(row,wait)
  hoop=self.asm(0x585a60,252)
  for row in['mov byte ptr [0x66b978], 0','push 0x654f80','push 0x648a40','push 0x63fac4','push 2','call 0x463600','call 0x59430c','push 1','mov edi, 0x200','mov ebp, 0x258','call dword ptr [edx + 0x38]','mov byte ptr [ecx + 0x365d], 0','call dword ptr [edx + 0x14]']:self.assertIn(row,hoop)
  self.assertEqual([self.text(a) for a in(0x654f8c,0x654f80,0x648a40,0x640b10,0x63fac4)],['Hoop','Gold Hoop','\\Resource\\Toyz\\','.toy','%s%s%s'])
  check=self.asm(0x585bb0,331)
  for row in['cmp dword ptr [esp + 0xc], 1','call 0x590200','cmp dword ptr [ecx + 0x4b30], 0x20e','mov byte ptr [0x66b978], 1','mov cl, byte ptr [0x66b978]','mov al, 1']:self.assertIn(row,check)
  self.assertEqual(self.asm(0x4c1c60,23)[1:5],['push -1','push ecx','push eax','mov ecx, 0x66a810']) # Host::MoveAlpoInside ignores its index
  remove=self.asm(0x5859c0,146);self.assertIn('call 0x4c21c0',remove);self.assertNotIn('call dword ptr [eax]',remove) # the Gold Hoop is removed from the Area, not deleted
  pole=self.asm(0x586740,368)
  for row in['inc eax','lea eax, [eax + eax*4]','shl eax, 1','mov ecx, 0x190','push 0x655224']:self.assertIn(row,pole)
  gates=self.asm(0x586da0,228)
  for row in['lea ebx, [edi - 0x32]','sub eax, 5','add eax, 5','mov dword ptr [esi + 0x3c80], 0','mov dword ptr [esi + 0x3cb8], 0x400']:self.assertIn(row,gates)
  slalom=self.asm(0x586e90,271)
  for row in['call 0x586c80','call 0x590200','call dword ptr [edx + 0x34]','mov byte ptr [ecx + esi + 0x3c7c], 1','mov al, byte ptr [esi + 0x3c7d]','cmp byte ptr [esi + 0x3c7e], dl','cmp byte ptr [esi + 0x3c7c], dl','cmp byte ptr [esi + 0x3c7f], dl','call 0x586da0','call 0x590170']:self.assertIn(row,slalom)
 def test_strings_groups_and_layers(self):
  rows={'monkey':('Monkey','\\Art\\Sprites\\MiniGames\\Monkey.spr','0xffff63c0'),'selector':('ObstacleCourseSelector','\\Art\\Sprites\\MiniGames\\OC_Selector_Bkgd.spr','0xffff8ad0'),
   'bridge':('Bridge','\\Art\\Sprites\\MiniGames\\Obstacle_Course.spr','0xffff63c0'),'table':('PauseTable','\\Art\\Sprites\\MiniGames\\Obstacle_Course.spr','0xffff63c0'),
   'pole':('SlalomPole','\\Art\\Sprites\\MiniGames\\Obstacle_Course.spr','0xffff63c0')}
  for kind,(name,path,layer) in rows.items():
   body=self.asm(BODIES[kind][3],800);texts=[self.text(int(r.split()[1],16)) for r in body if r.startswith('push 0x6') and 0x630000<=int(r.split()[1],16)<0x660000]
   self.assertIn(name,texts,kind);self.assertIn(path,texts,kind);self.assertIn(f'mov dword ptr [esi + 0x3b6c], {layer}',body,kind)
  button=self.asm(0x584ed0,418);self.assertIn('mov dword ptr [esi + 0x3b6c], 0xffffb1e0',button);self.assertIn('push 0x654d9c',button)
  self.assertEqual(self.text(0x654d9c),'ObstacleCourseSelectorButton');self.assertEqual(self.text(0x654dbc),'\\Art\\Sprites\\MiniGames\\')
  for address,text in[(0x65455c,'Bridgestill'),(0x6550cc,'PauseTablestill'),(0x655224,'Polestill'),(0x654b6c,'WakeUpAnim'),(0x654ba4,'FrownAnim'),(0x654bb0,'GrinAnim'),(0x65525c,'SpriteSlalomController')]:self.assertEqual(self.text(address),text)
  # The selector and the slalom clone their own (empty) +4, not the library argument.
  self.assertIn('mov ecx, dword ptr [esi + 4]',self.asm(0x585460,445));self.assertIn('mov ecx, dword ptr [esi + 4]',self.asm(0x586aa0,465))
 def test_port_names_its_original_bodies(self):
  game=(ROOT/'web/petz/native-mini-game-obstacle-course.js').read_text(encoding='utf-8');kids=(ROOT/'web/petz/native-mini-game-obstacle-course-children.js').read_text(encoding='utf-8')
  for token in['58fae0','58fbe0','58fc10','58fd10','58fe10','590290','590390','590430','590570','590590','590600','590650','590790','590260','593c30','58fef0','590170','590200','590240']:self.assertIn(token,game)
  for kind,bodies in BODIES.items():
   for address in bodies:self.assertIn(f'{address:x}',kids,kind)
  for token in['584b40','584b20','584b90','584bf0','584e50','584e40','585620','585080','5851c0','5853e0','585440','585650','5856d0','583230','586290','585bb0','585b90','585b60','586c80','586da0','586e90','588590','5885a0','4cfdc0','654cd0','654ce0']:self.assertIn(token,kids)

 def test_original_remove_clears_actual_parent_even_when_receiver_does_not_contain_toy(self):
  # Hoop5859c0 passes its saved Area even after the toy acquired another owner.
  # RemAlpo's not-found branch still unlinks the toy's actual parent reference.
  raw=self.data(0x4c21c0,258)
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'615fe9c5062eb53d6122ebe846ebd6a0f770cb3c40b4566d76d1ec3c69e29df6')
  instructions={i.address:f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(raw,0x4c21c0)}
  for address,text in {
   0x4c2238:'jl 0x4c222e',0x4c223a:'jmp 0x4c2243',
   0x4c223c:'mov dword ptr [ebx + eax*4], 0',
   0x4c2248:'call dword ptr [edx + 0x2c]',
   0x4c224b:'mov ecx, dword ptr [edi + 0x3b64]',
   0x4c2251:'lea eax, [edi + 0x3b58]',0x4c2259:'je 0x4c227e',
   0x4c2277:'mov dword ptr [eax + 0xc], 0',
   0x4c2287:'call dword ptr [eax + 0x200]',0x4c22bf:'ret 4',
  }.items():self.assertEqual(instructions[address],text,hex(address))

if __name__=='__main__':unittest.main()
