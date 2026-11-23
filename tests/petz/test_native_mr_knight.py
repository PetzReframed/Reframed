"""Original Mr Knight (MG_MrKnight, type 7, the Fantasy Castle's rock-paper-scissors game) bodies, tables and rules."""
import hashlib,os,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
ROOT=Path(__file__).resolve().parents[2]
CHILDREN={ # root, Host, sound member, head, vbtable, Host vbtable
 'arm':(0x5c5758,0x5c5724,0x5c5714,0x5c5704,0x5c5a40,0x5c5a38),'armhead':(0x5c5ac0,0x5c5a8c,0x5c5a7c,0x5c5a6c,0x5c5da8,0x5c5da0),
 'head':(0x5c5e28,0x5c5df4,0x5c5de4,0x5c5dd4,0x5c6110,0x5c6108),'blue':(0x5c6190,0x5c615c,0x5c614c,0x5c613c,0x5c6478,0x5c6470),
 'rock':(0x5c64f8,0x5c64c4,0x5c64b4,0x5c64a4,0x5c67e0,0x5c67d8),'paper':(0x5c6840,0x5c680c,0x5c67fc,0x5c67ec,0x5c6b28,0x5c6b20),
 'scissor':(0x5c6b88,0x5c6b54,0x5c6b44,0x5c6b34,0x5c6e70,0x5c6e68),'red':(0x5c6ef0,0x5c6ebc,0x5c6eac,0x5c6e9c,0x5c71d8,0x5c71d0),
 'scoreboard':(0x5c7258,0x5c7224,0x5c7214,0x5c7204,0x5c7540,0x5c7538)}
# Constructor, deleting wrapper, Init and PlayAnim by child.
BODIES={'arm':(0x58b6a0,0x58b780,0x58b7f0,0x58b8e0),'armhead':(0x58ba50,0x58bb30,0x58bba0,0x58bc90),'head':(0x58be20,0x58bf00,0x58bf70,0x58c060),
 'blue':(0x58c1d0,0x58c2c0,0x58c330,0x58c420),'rock':(0x58c590,0x58c670,0x58c6e0,0x58c7d0),'paper':(0x58c8d0,0x58c9b0,0x58ca20,0x58cb10),
 'scissor':(0x58cc50,0x58cd30,0x58cda0,0x58ce90),'red':(0x58d0d0,0x58d1b0,0x58d220,0x58d310),'scoreboard':(0x58d480,0x58d560,0x58d5d0,0x58d6c0)}
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class MrKnightEvidence(unittest.TestCase):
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
  # The nine children, the game (with its two jump tables), the shared stop and MiniGameController::Stop.
  for address,size,digest in [
   (0x58b6a0,212,'25c8951cf9b4b8cb8757ae820968ce01df2821c9d61d79f2bdc3a91ccb4528f5'),
   (0x58b780,41,'cd75cc4cf018b0b64a5fdde786a819202980b561764c206784c8db531bd95102'),
   (0x58b7b0,51,'1774299d260883b2219b5f7e808dd2308df83d60456d0cf5961510aadb2cddea'),
   (0x58b7f0,231,'1d7614b7691894f3a110ad1264e66d691cfa798f47fa799be237a98cc70609c9'),
   (0x58b8e0,110,'2518a908698ec0e62b2d5d1a73fbae202dc1f9f65b547e7d24e58939842306c6'),
   (0x58ba50,212,'ffe5273adb3a5ce88884bd59a22f23d1dde1cd9c420751424859175da4877e5e'),
   (0x58bb30,41,'c452e58873c1fbe56040a110d1679f630bdb8331a3a1085a0265894d565cda76'),
   (0x58bb60,51,'27b44e9923ab56c0efab8cec772b27098e7ea8cf08f7f70f1faad8b867c31533'),
   (0x58bba0,231,'9e7b6e4450f9f516bf23993b97d8f64ae749adffc24fe3a16b8c1b7aa14dea1e'),
   (0x58bc90,110,'59049582a6f6de7f0fc4f7509705982517689be1760d24a287a33f5f40aafa11'),
   (0x58bd00,28,'1c3be6035ea542b94032eacc6a1a009dd041d1869a0d2b0e59e3214d8a2bb74b'),
   (0x58be20,212,'4acbb3abf66edb6eb3bfe66287f5e0b3a7ae472f7f0b46b671306e99df66a4f0'),
   (0x58bf00,41,'cf716c161534b84b4aa40d2b3f6446fa10a87f30f1e5590c85a547d469b30439'),
   (0x58bf30,51,'5c73766bfd15a664cc3f80f5fa2d7298b93f6eeaa05a3fa3b59b4494daf1aa3b'),
   (0x58bf70,231,'49f1cfff807b50f81edf1592445a9c648a2c0f633faf714792f0fb52c8660cbb'),
   (0x58c060,110,'3b379d4a0b219250a528de9762bde0fa23ac3a5f2d9a540f3ff11407bf004574'),
   (0x58c1d0,211,'d1d48ee5457aab6dc4d480bfa45f28d08296f8108ab9ce9208e5b174fd1d8902'),
   (0x58c2b0,7,'b2678ed213e2cd5d817e501bc19b123c364498f7c1553504967b81ead2e77286'),
   (0x58c2c0,41,'a293db506620434b96d84b73de4251016590b0297b5bd3ba671c7081130f6e91'),
   (0x58c2f0,51,'b028f9d934f03734ff64ecdb43fd53c9aea300f3a7fd2719576742845294391e'),
   (0x58c330,231,'f20b5b76467c9894be8f1e39d298ec9afa83496dce6a076c0cdc86ba5d180b01'),
   (0x58c420,97,'fa27b21ae86b10fa89711bc5d25884ef4d163d1ee514eb8fca7b463b0888d195'),
   (0x58c590,212,'f33706394bce9be586cf661f251cf32fa66ece2be008c9c2a30ec13836f8ef8f'),
   (0x58c670,41,'ab13d5ee08ce71ff76dd3f1b8458ff89b5d32658aeba8b83b0214cd68d9ef84d'),
   (0x58c6a0,51,'0427f924d900c0c8d35d2e65f4f3139a77c050ba24bec4314b46fef1a4cb7bf8'),
   (0x58c6e0,231,'88e2586ea4ea38a4a6baf9b0e2efc880e8e946aa55d84fce4d4683b7003d44d3'),
   (0x58c7d0,86,'57d919a8c2b40f6dc9a6e18ad6faabc5502ae17e42fc30d3c5f7d2224cf89623'),
   (0x58c830,147,'aea72c04b0f9bcb4483f074deca0517dc995d5465a759497bea59b2c30d88463'),
   (0x58c8d0,212,'3b1f7c1ddf025f7d68aedd48106ead61198a58d73465ebe26b48ba414995c099'),
   (0x58c9b0,41,'23150e001e59db209821bdeefc3e9247bd1689419b9e2804e68598ff553ab816'),
   (0x58c9e0,51,'ee4c6820e1983c4c38f0282b32b5ed0b755dbfa961abcb225e29dc250fdb0a98'),
   (0x58ca20,231,'80b9038359e633c1f77f2cfd42ae6302372d5d2fe89464e3344825ff180b490f'),
   (0x58cb10,86,'2e87117f6bdcb91d428e987e74b0c25c991e916d0287f668ff4067e6ad7910dd'),
   (0x58cb70,13,'2db14e94d944b88240d318d913bc846c08da60db136644f8e4fe2ea12f46c665'),
   (0x58cb80,147,'315b11ff843c13637a7e9d616a971fe3c76dc8081a37c9b04f0d619788976c27'),
   (0x58cc20,48,'b8f8e1921754474f60ee7aadc535c2de519620a6dcb524e09f966409b4026440'),
   (0x58cc50,212,'bc537aa28bf6a13d5b1a8d2c6dd41547404dc62f09bcae07de794ec533d03e05'),
   (0x58cd30,41,'30f053b874e50098ee177e9eab89aeb875b66531fa16d11867d5aede12591054'),
   (0x58cd60,51,'6de724c41244c03134742b35f00d83a451788fff20c3f2fefcca97aa66a867ad'),
   (0x58cda0,231,'59b096cc44d6d6347b0ba1dcda099123dd67da352e0ef92cede767630f565e0f'),
   (0x58ce90,86,'7f166c6acad850a308186549c14f9a2f98a44196966f90af7de70e9bdb73b57f'),
   (0x58cef0,147,'69196ab4e71553b1c61d65d7bb6229a4847f73ec8d3ae0d5ffb58acd7edd1779'),
   (0x58d0d0,211,'d26e2f6fe5deceab2b60e031e07d591a6c90e261fbb93814a7fea7f013eb314d'),
   (0x58d1b0,41,'a222425c1a100d81e4d562dad808aca91a24ea04eacf383426a745bc6d519f36'),
   (0x58d1e0,51,'8c3a50d6029b7b90c5a6cf320cbb6e9e032ed0aaf249528801b2b63754ee45d8'),
   (0x58d220,231,'a1b72362526f6310dacd77585e53d59b86e47fe874008203765fddb3e8768627'),
   (0x58d310,97,'f3a43eac325d59c5512391b7a4f4fc04f22df4cba2490447e5b11c226024b64d'),
   (0x58d480,212,'fa8de0f622b7a86d3dfb6dee0257574af368ff7582866f6e5f376a7d34ff4e40'),
   (0x58d560,41,'ebeee8b0b731defb7032252306b8a6a7d77a65cba1e551e8e16ad4657bcc7c43'),
   (0x58d590,51,'c32646c2a98aad4656c9c6f735b80c903d0cbf41ddfaeff30430dc298414c87a'),
   (0x58d5d0,231,'d02c15f4d93505b627e76921f1381ca7e136fe68ad91bf4d3c8548d3a7bffabd'),
   (0x58d6c0,86,'efe070adb38529bc7e36e1a4d35417dc463a170711c8e2f0c170e3a6f350b260'),
   (0x58e940,295,'c7bd8ec7404fa9b9b12255540cf3ba1c36bcd7c88f3fff412c452408df8364b6'),
   (0x58ea70,41,'af96806b7db3b4ff2dbd0c6405b43acccea48558126485c816b96050ceb59b2b'),
   (0x58eaa0,403,'e90fc0108d1b7c48e46382863dc7b85fb7e26d83affb84836d965e649ecf963e'),
   (0x58ec40,903,'145d8b8ad908d9d56c7c7e1ed8941672b7894fac14cfb73bd31989b178d85b06'),
   (0x58efd0,224,'73ef8370951d3f0535005428b31f086508f6c39952b4db9ba9699458d83b61b0'),
   (0x58f0b0,20,'99db8e95ec83308a014c215a153a55d7dc17098dda4b771bc147769ff4557b4c'),
   (0x58f0d0,132,'cb0a92e3c365ed0f90e5a985f9e0e7395309d659d2d59d815dbe64f038547d6e'),
   (0x58f160,91,'71c9f705d2baae543df1a1c6db85e70c715fd5352e1158be71714a0fe15afb1e'),
   (0x58f1c0,11,'7de8dc8794ab790dbeda0f011147d4f54dbe2dbf96e90ff695e1d8393bd10bf5'),
   (0x58f1d0,85,'c1301df12ac1010e1c0ead19ddbae6b2b19c174e725ddd6cb0343fe1f6cf4d22'),
   (0x58f230,221,'69860660e243ff178d9a3997c6c12feba2a50e6b89c667d146edd9f1d2ae34a5'),
   (0x58f310,396,'2a8f241c518f165cf6201f4e6b183b81eb8f1b26794344cdf88fa1eabc432e78'),
   (0x58f4a0,385,'bce6e30886e697e12faf0b76f8a3b84efef3bf19a7807a86dc5025cb141a570c'),
   (0x58f630,74,'9a0736ee886e4f8f76e995780a6a3f32d1cb00cb5cb8034b74aa68cdf0c9a38f'),
   (0x58f680,368,'ecf840add1d0f55cf4b50e817d258eaa3b946b2e3f6b8e2957e062c8730b02cf'),
   (0x58f7f0,366,'8a3a6441506bfa84bb434b66516cfb71e0bd381a066c470faae24df55a62f01d'),
   (0x58f960,123,'6455e1a0567aaf7d47997881504cbc494fd6c86359cd40adec17827175c3187d'),
   (0x5910d0,45,'d2269e59ed7c987e0ab5b6d847d2ac911a045afebfb2b3d11b1024ae5d3bb2b9'),
   (0x593570,42,'05423f32a2eb4ab3cd335e0c0a84233500d6819f55720d87a23b08c22bbae070'),
  ]:
   self.assertEqual(hashlib.sha256(self.data(address,size)).hexdigest(),digest,hex(address))
 def test_factory_and_class_slots(self):
  start=self.asm(0x593400,328);self.assertIn('push 0x42e4',start);self.assertIn('call 0x58e940',start)
  root=0x5c7970
  slots={0:0x58ea70,0x48:0x4207b0,0x74:0x4ac7e0,0x188:0x584210,0x2d8:0x58f1c0,0x2dc:0x58f1d0,0x2e0:0x58f230,0x2e4:0x58f310,0x2e8:0x58f4a0,0x2ec:0x58f630,0x2f0:0x58f680,0x2f4:0x58f7f0,0x2f8:0x4098f0,0x2fc:0x58f960,0x300:0x58efd0,0x2a4:0x593cc0,0x304:0x593b50,0x308:0x593b70,0x30c:0x58ec40,0x318:0x58f160,0x31c:0x5910d0,0x320:0x405ce0,0x324:0x58f0d0}
  for slot,address in slots.items():self.assertEqual(self.dwords(root+slot,1)[0],address,hex(slot))
  self.assertFalse(0x401000<=self.dwords(root+0x328,1)[0]<0x5a0000)
  self.assertEqual(self.dwords(0x5c793c,1)[0],0x4a7070);self.assertEqual(self.dwords(0x5c793c+8,1)[0],0x4a7670)
  self.assertEqual(self.dwords(0x5c7ca0,2),(0xfffffed0,0x41a8));self.assertEqual(self.dwords(0x5c7c98,2),(0xfffffffc,0xea4))
  ctor=self.asm(0x58e940,295)
  for row in['mov dword ptr [esi], 0x5c7970','mov dword ptr [esi + 0x3430], 0x5c793c','mov dword ptr [esi + 0x364c], 0x5c792c','mov dword ptr [edx + esi + 0x130], 0x5c791c','lea eax, [esi + 0x42d8]','call 0x5935a0','mov dword ptr [esi + 0x3c64], eax']:self.assertIn(row,ctor)
  hosts={'rock':0x58c830,'paper':0x58cb80,'scissor':0x58cef0}
  for kind,(root,host,member,head,vb,hostVb) in CHILDREN.items():
   ctor,wrapper,_,_=BODIES[kind]
   for slot,address in{0:wrapper,0x74:0x58cc20,0x188:0x584210,0x1ac:0x4ad580,0x21c:0x420960,0x2d8:0x58cb70,0x2dc:0x58c2b0}.items():self.assertEqual(self.dwords(root+slot,1)[0],address,(kind,hex(slot)))
   self.assertFalse(0x401000<=self.dwords(root+0x2e0,1)[0]<0x5a0000,kind)
   self.assertEqual(self.dwords(host,1)[0],hosts.get(kind,0x4a7070),kind);self.assertEqual(self.dwords(host+8,1)[0],0x58bd00,kind)
   self.assertEqual(self.dwords(vb,2),(0xfffffed0,0x3b38),kind);self.assertEqual(self.dwords(hostVb,2),(0xfffffffc,0x834),kind)
   body=self.asm(ctor,212)
   for row in[f'mov dword ptr [esi], {hex(root)}',f'mov dword ptr [esi + 0x3430], {hex(host)}',f'mov dword ptr [esi + 0x364c], {hex(member)}',f'mov dword ptr [ecx + esi + 0x130], {hex(head)}',f'mov dword ptr [esi + 0x130], {hex(vb)}',f'mov dword ptr [esi + 0x3434], {hex(hostVb)}','lea eax, [esi + 0x3c68]','mov dword ptr [esi + 0x3c60], edx']:self.assertIn(row,body,kind)
   self.assertIn('mov byte ptr [esi + 0x3c64], bl' if kind in('blue','red') else 'mov byte ptr [esi + 0x3c64], 1',body,kind)
  # Host update 58bd00: AlpoSprite::RunUpdate first, then +1f8. Draw 58cc20: a strip and +3c64, then AlpoSprite::Draw.
  self.assertEqual(self.asm(0x58bd00,28)[2:6],['call 0x4a7670','mov eax, dword ptr [esi - 0x3430]','lea ecx, [esi - 0x3430]','call dword ptr [eax + 0x1f8]'])
  draw=self.asm(0x58cc20,48);self.assertIn('mov eax, dword ptr [ecx + 0x3c24]',draw);self.assertIn('mov al, byte ptr [ecx + 0x3c64]',draw);self.assertIn('call 0x4ac7e0',draw)
  self.assertEqual(self.asm(0x58cb70,13),['mov al, byte ptr [esp + 4]','mov byte ptr [ecx + 0x3c64], al','ret 4'])
 def test_state_dispatch_and_sound_tables(self):
  # +324: states 0..7 -> +2d8..+2f4, 8 nothing, 9 -> +2fc.
  self.assertEqual(self.dwords(0x58f12c,10),(0x58f0e2,0x58f0ea,0x58f0f2,0x58f0fa,0x58f102,0x58f10a,0x58f112,0x58f11a,0x58f12a,0x58f122))
  self.assertEqual(self.asm(0x58f12a,1),['ret ']);self.assertEqual(self.asm(0x58f122,8),['mov eax, dword ptr [ecx]','jmp dword ptr [eax + 0x2fc]'])
  # +300 events 0..5 -> 0xf, 0x16, 0xa, 0x10 (player wins), 0x28 (knight wins), 2; volume 100; each its own 20-byte result.
  self.assertEqual(self.dwords(0x58f098,6),(0x58efe7,0x58f004,0x58f021,0x58f03e,0x58f05b,0x58f078))
  for case,(sound,slot) in zip(self.dwords(0x58f098,6),[(0xf,0x10),(0x16,0x24),(0xa,0x38),(0x10,0x4c),(0x28,0x60),(2,0x74)]):
   body=self.asm(case,30);self.assertIn(f'push {hex(sound) if sound>9 else sound}',body);self.assertIn('push 0x64',body);self.assertIn(f'lea edx, [esp + {hex(slot)}]',body)
  self.assertIn('sub esp, 0x78',self.asm(0x58efd0,12))
  start=self.asm(0x58f160,91)
  for row in['mov dword ptr [esi + 0x42c8], ebx','mov byte ptr [esi + 0x42b4], bl','mov dword ptr [esi + 0x42cc], eax','mov dword ptr [esi + 0x42d4], eax','mov dword ptr [esi + 0x3c6c], ebx','call dword ptr [edx + 0x30c]','call dword ptr [eax + 0x300]']:self.assertIn(row,start)
  # Init 58ec40: arm, head, scoreboard, Rock, Paper, Scissor, ArmHead, then three Blue/Red pairs; each (game, 1).
  init=self.asm(0x58ec40,903);calls=[r.split()[1] for r in init if r.startswith('call 0x58')]
  self.assertEqual(calls,['0x58b6a0','0x58b7f0','0x58be20','0x58bf70','0x58d480','0x58d5d0','0x58c590','0x58c6e0','0x58c8d0','0x58ca20','0x58cc50','0x58cda0','0x58ba50','0x58bba0','0x58c1d0','0x58c330','0x58d0d0','0x58d220'])
  self.assertIn('call 0x593850',init);self.assertEqual(init.count('push 0x3c74'),9);self.assertEqual(init.count('push 0xfa0'),9);self.assertEqual(init.count('call dword ptr [edx + 0xa8]')+init.count('call dword ptr [eax + 0xa8]'),9)
  for row in['mov dword ptr [esi + 0x4280], eax','mov dword ptr [esi + 0x4284], eax','mov dword ptr [esi + 0x4288], eax','mov dword ptr [esi + 0x42a8], eax','mov dword ptr [esi + 0x42ac], eax','mov dword ptr [esi + 0x42a4], eax','mov dword ptr [esi + 0x42b0], eax','lea edi, [esi + 0x4298]','mov dword ptr [edi - 0xc], eax','mov dword ptr [edi], eax','mov ebp, 3','mov al, 1']:self.assertIn(row,init)
 def test_strings_groups_and_layers(self):
  rows={'arm':('Knight_Arm',r'\Art\Sprites\MiniGames\Knight_Arm.spr','0xffff3cb0'),'armhead':('Knight_Arm_Head',r'\Art\Sprites\MiniGames\Knight.spr','0xffff8ad0'),
   'head':('Knight_Head',r'\Art\Sprites\MiniGames\Knight_Head.spr','0xffff8ad0'),'blue':('Knight_Blue',r'\Art\Sprites\MiniGames\MrKnight_Blue.spr','0xffffb1e0'),
   'rock':('MrKnight_Rock',r'\Art\Sprites\MiniGames\Rock.spr','0xffff8ad0'),'paper':('MrKnight_Paper',r'\Art\Sprites\MiniGames\Paper.spr','0xffff8ad0'),
   'scissor':('MrKnight_Scissor',r'\Art\Sprites\MiniGames\Scissor.spr','0xffff8ad0'),'red':('Knight_Red',r'\Art\Sprites\MiniGames\MrKnight_Red.spr','0xffffb1e0'),
   'scoreboard':('Knight_Scoreboard',r'\Art\Sprites\MiniGames\MrKnight_Scoreboard.spr','0xffff8ad0')}
  for kind,(name,path,layer) in rows.items():
   body=self.asm(BODIES[kind][2],231);pushes=[int(r.split()[1],16) for r in body if r.startswith('push 0x6')]
   self.assertEqual([self.text(p) for p in pushes],[name,path],kind);self.assertIn(f'mov dword ptr [esi + 0x3b6c], {layer}',body,kind)
   for row in['sub esp, 0x434','push 4','call 0x4c8f70','push 0x150','call 0x434980','call 0x434c40','call 0x4cdca0','call 0x4cdec0','mov byte ptr [esi + 0x3b78], 1','ret 8']:self.assertIn(row,body,kind)
   self.assertNotIn('call 0x4351a0',body,kind) # no group until state 1
  groups={0x656ba8:['handLoopanim','introanim','paperanim','rockanim','reststill','sissorsanim'],0x656d7c:['loosesanim','winsanim'],0x656f10:['AsleepHoldstill','awakeHoldstill','fallAsleepanim','turnHoldstill','turnIntroanim','turnOutroanim','wakeUpanim'],
   0x657104:['Blue1still','Blue2still','Blue3still'],0x65750c:['Red1still','Red2still','Red3still'],0x6572a8:['ScissorBtnstill','RockBtnstill','PaperBtnstill'],0x6576ac:['backgroundstill']}
  for table,names in groups.items():self.assertEqual([self.text(p) for p in self.dwords(table,len(names))],names,hex(table))
  # PlayAnim: indexed tables (Arm, ArmHead, Head dirty the old rectangle first; Blue, Red do not); the buttons and scoreboard one group.
  for kind,table,dirty in[('arm',0x656ba8,True),('armhead',0x656d7c,True),('head',0x656f10,True),('blue',0x657104,False),('red',0x65750c,False)]:
   body=self.asm(BODIES[kind][3],110);self.assertIn(f'mov eax, dword ptr [edi*4 + {hex(table)}]',body,kind);self.assertEqual('call dword ptr [edi + 0x48]' in body,dirty,kind);self.assertIn('ret 4',body)
  for kind,pointer in[('rock',0x6572ac),('paper',0x6572b0),('scissor',0x6572a8),('scoreboard',0x6576ac)]:
   body=self.asm(BODIES[kind][3],86);self.assertIn(f'mov eax, dword ptr [{hex(pointer)}]',body,kind);self.assertNotIn('call dword ptr [edi + 0x48]',body);self.assertEqual(body[-1],'ret ')
 def test_choice_and_outcome_rules(self):
  # Buttons: AlpoSprite::RunClicks, then nothing grabbed (+21c), held (66a094) or captured (66a0a4), a fresh
  # press (Shell +2da set, +2db clear) at Shell +2f8 inside +28 (half-open) chooses 1 Rock, 2 Paper, 3 Scissor.
  for host,choice in[(0x58c830,1),(0x58cb80,2),(0x58cef0,3)]:
   body=self.asm(host,147)
   for row in['call 0x4a7070','call dword ptr [eax + 0x21c]','mov eax, dword ptr [0x66a094]','mov eax, dword ptr [0x66a0a4]','add esi, 0x2f8','call dword ptr [edx + 0x28]','mov ecx, dword ptr [ebx + 0x830]',f'push {choice}','call 0x58f0b0']:self.assertIn(row,body,hex(host))
   self.assertIn('mov cl, byte ptr [eax + 0x2da]',body);self.assertIn('mov cl, byte ptr [eax + 0x2db]',body)
  self.assertEqual(self.asm(0x58f0b0,20),['mov eax, dword ptr [esp + 4]','mov byte ptr [ecx + 0x42b4], 1','mov dword ptr [ecx + 0x42c4], eax','ret 4'])
  # State 1: scoreboard, arm intro (1), head wakeUpanim (6), Rock, Scissor, Paper.
  one=self.asm(0x58f1d0,85);self.assertEqual([r for r in one if r.startswith(('call','push'))],['push esi','call 0x58d6c0','push 1','call 0x58b8e0','push 6','call 0x58c060','call 0x58c7d0','call 0x58ce90','call 0x58cb10'])
  # State 2: once the arm is idle, the hand loop and the knight's (rand>>2)%300 choice: <100 rock, <200 paper, else scissors.
  two=self.asm(0x58f230,221)
  for row in['call dword ptr [0x5a73a8]','sar eax, 2','mov ecx, 0x12c','cmp edx, 0x64','cmp edx, 0xc8','mov dword ptr [ebx + 0x42c0], 1','mov dword ptr [ebx + 0x42c0], 2','mov dword ptr [ebx + 0x42c0], 3','mov dword ptr [ebx + 0x3c6c], 3','mov byte ptr [ebx + 0x42b4], 0']:self.assertIn(row,two)
  # State 3: exactly one pet, else state 6 (the knight wins); then the reveal 3 rockanim, 2 paperanim, 5 sissorsanim.
  three=self.asm(0x58f310,396)
  for row in['call 0x41b990','cmp dword ptr [esp + 0xc], 1','mov dword ptr [esi + 0x3c6c], 6','mov dword ptr [esi + 0x3c6c], 4','mov esi, dword ptr [esi + 0x42c0]','push 5','push 2','push 3']:self.assertIn(row,three)
  # State 4: a tie replays; the knight wins (p,k) = (1,2), (3,1), (2,3); two wins end the game.
  four=self.asm(0x58f4a0,385)
  for row in['mov dword ptr [esi + 0x3c6c], 5','cmp eax, 1','cmp ecx, edx','cmp eax, 3','cmp ecx, 1','cmp ecx, 3','mov dword ptr [esi + ecx*4 + 0x42cc], edx','mov dword ptr [esi + ecx*4 + 0x42cc], 1','cmp dword ptr [edi + 0x40], 1','call dword ptr [edx + 0x2d8]','call 0x58c420','call 0x58d310','mov dword ptr [esi + 0x3c6c], 7','push 3','mov dword ptr [esi + 0x3c6c], 6','push 4']:self.assertIn(row,four)
  self.assertIn('mov dword ptr [esi + 0x42bc], ecx',four);self.assertIn('mov dword ptr [esi + 0x42b8], ecx',four)
  five=self.asm(0x58f630,74);self.assertIn('call dword ptr [eax + 0x300]',five);self.assertIn('call 0x58b8e0',five);self.assertIn('mov dword ptr [esi + 0x3c6c], 2',five)
  lose=self.asm(0x58f680,368);self.assertNotIn('call dword ptr [edx + 0x308]',lose);self.assertIn('inc dword ptr [eax + 0x5bc58]',lose);self.assertNotIn('0x5bc54',' '.join(lose))
  win=self.asm(0x58f7f0,366);self.assertIn('call dword ptr [edx + 0x308]',win);self.assertIn('mov dword ptr [eax + 0x5bc54], edx',win);self.assertIn('inc dword ptr [eax + 0x5bc58]',win);self.assertIn('mov byte ptr [esi + 0x427c], 1',win)
  # Both endings: the arm and head hidden, the ArmHead plays 1 winsanim (knight) or 0 loosesanim (player), state 9.
  for body,group in[(lose,'push 1'),(win,'push ebx')]:
   i=body.index('call 0x58bc90');self.assertEqual(body[i-1],group);self.assertIn('mov dword ptr [esi + 0x3c6c], 9',body);self.assertIn('call dword ptr [eax + 0x2d8]',body);self.assertIn('call dword ptr [edx + 0x2d8]',body)
  nine=self.asm(0x58f960,123)
  for row in['mov eax, dword ptr [ecx + 0x4284]','mov eax, dword ptr [ecx + 0x42b0]','mov eax, dword ptr [ecx + 0x4278]','mov al, byte ptr [ecx + 0x427c]','call dword ptr [eax + 0x31c]']:self.assertIn(row,nine)
  stop=self.asm(0x5910d0,45);self.assertIn('mov ecx, dword ptr [eax + 0x21c]',stop);self.assertIn('call dword ptr [edx + 0x2d8]',stop);self.assertIn('call 0x593570',stop)
 def test_port_names_its_original_bodies(self):
  game=(ROOT/'web/petz/native-mini-game-mr-knight.js').read_text(encoding='utf-8');kids=(ROOT/'web/petz/native-mini-game-mr-knight-children.js').read_text(encoding='utf-8')
  for token in['58e940','58ea70','58eaa0','58ec40','58efd0','58f160','58f1c0','58f1d0','58f230','58f310','58f4a0','58f630','58f680','58f7f0','58f960','58f0d0','5910d0']:self.assertIn(token,game)
  for kind,bodies in BODIES.items():
   for address in bodies:self.assertIn(f'{address:x}',kids,kind)
  for token in['58cb70','58cc20','58bd00','58c830','58cb80','58cef0','58f0b0','656ba8','656d7c','656f10','657104','65750c','6576ac']:self.assertIn(token,kids)

if __name__=='__main__':unittest.main()
