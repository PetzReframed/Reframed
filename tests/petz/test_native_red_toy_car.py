"""Read-only complete Red Toy Car bodies and source-level ownership/behavior contracts."""
import hashlib,math,os,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
BODIES=[['0x1110', 390, '4763a6d5dcb08be1f8421d01419e7fd5749d35f86bcb123c37e1e22e63ffd003'], ['0x12a0', 7, '6b411b8dfbf94095155a1fac97353a1aa0d23527829f6dc72a62e6627ce76953'], ['0x12b0', 32, '1ef89401ec95e59700558ff0b415c6892d4c2aa1a49b27ba999e114c10a0b10c'], ['0x12d0', 43, '2ed2e666d02992452fb171d8eb5a62a506f6a66e442bc357ff76f45935a20fe5'], ['0x1300', 438, 'af11fbfb455e0042633ca2e8364ef3f7e5f2aefaf098ad2d3d6ff89466568cf5'], ['0x14c0', 27, 'c075dd21cb8d9b71890a281811cb4895de1dddc9429333df70f6116f25270577'], ['0x14e0', 375, 'edfb71959b1ef2967d50a6bd71bc937339bbe2045da5b59ee41961b1126d9bbe'], ['0x1660', 233, '304f9cf34959f3952304cb895bfc8e315500d15532587000497440a7d8d097f0'], ['0x1750', 4108, '2736abf70a4295c135c21c0ba5374721c57e13583dd047b7700f5e309982952b'], ['0x2760', 66, '212c628d310287122e535122af1ad57861325891ee27015af0832d9cd675758a'], ['0x27b0', 265, '61ffdb92b42aeba1ded521fb6de2dcd8d2285d1fea8eb568814789d0154efc64'], ['0x28c0', 119, '682f7c13e6395d7621e03d233d282a142dbabe2372aee2bb786bb539c587328c'], ['0x2940', 796, '8ed1cfc445b2a2a2488a93ea8b9b2b42ba2f64b611185297d9bcb0029f5059fe'], ['0x2c60', 214, '4c06e89f1a58dca61c6cca94312c2f7829791f73cd36bc40850086601919f04b'], ['0x2d40', 29, 'edaaee116458b3ae6f8f6691ea777499a2d9f04746bc4d1d004ea797092cd619'], ['0x2d60', 1264, '6ab1ad2dd62ff1b750146d5e3d5094e0c36711d38cc963219f30d1bee201fffb'], ['0x3250', 62, '0239a27e736da166e2ef82202cd143b55476928ace1cf5af65124b95052e800a'], ['0x3290', 44, 'e96efe9d8f9cf67d97d4dee403a01c01adc39dd04d885af49bf84ad2eab0ae8d'], ['0x32c0', 180, '4b95b8f14627d367518b3fa731a7fcd27d5efc1cf33a939173f666110acff8ce'], ['0x3380', 32, '23f627682603c478297d8edfff9ed636cbcb02590ef3cca1adbfad3ee4906c09'], ['0x33a0', 33, '22c14f54681c7bfd47c773d739df883f43fc6536c6c4f9c7ae2f44b5e85104d2']]

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class RedToyCarSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  game=Path(os.environ['PETZ_GAME_DIR'])
  raw=(game/'Resource/Toyz/Red Toy Car.toy').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='cdaca94d8bccde4f2055711ab482f49fef064986ba6498aec8a0c60fa7f5da5e'
  exe=(game/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(exe).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw);cls.exe=pefile.PE(data=exe);cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
  exports={s.ordinal:0x400000+s.address for s in cls.exe.DIRECTORY_ENTRY_EXPORT.symbols}
  cls.imports={i.address:exports.get(i.ordinal) for m in cls.pe.DIRECTORY_ENTRY_IMPORT for i in m.imports}
 def asm(self,a,n):return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.pe.get_data(a,n),0x10000000+a)]
 def test_complete_bodies_include_all_branches_and_inline_switch_tables(self):
  for address,size,digest in BODIES:
   with self.subTest(address=address):self.assertEqual(hashlib.sha256(self.pe.get_data(int(address,16),size)).hexdigest(),digest)
 def test_every_primary_and_host_slot(self):
  own={0:0x12d0,0x198:0x2760,0x19c:0x27b0,0x200:0x2d40,0x27c:0x12a0,0x2a8:0x2c60,0x2bc:0x1660,0x2e4:0x14e0,0x2ec:0x28c0,0x2f0:0x2940,0x2f4:0x12b0,0x2f8:0x2d60,0x2fc:0x3250}
  for table,size,base in [(0x54f8,0x300,0x5ab954),(0x54c4,0x30,0x5ab920)]:
   for slot in range(0,size,4):
    address=struct.unpack('<I',self.pe.get_data(table+slot,4))[0]
    thunk=self.pe.get_data(address-0x10000000,6)
    if thunk[:2]==b'\xff\x25':address=self.imports[struct.unpack('<I',thunk[2:])[0]]
    expected=0x10001750 if table==0x54c4 and slot==8 else 0x10000000+own[slot] if table==0x54f8 and slot in own else struct.unpack('<I',self.exe.get_data(base+slot-0x400000,4))[0]
    self.assertEqual(address,expected,(hex(table),hex(slot)))
 def test_factory_and_owned_goal_vector_lifetime(self):
  factory=self.asm(0x32c0,158);self.assertIn('push 0x3cbc',factory);self.assertIn('call 0x10001110',factory)
  ctor=self.asm(0x1110,390);self.assertIn('sub esp, 8',ctor);self.assertIn('lea eax, [esi + 0x3cb0]',ctor)
  for at in ['0x3c78','0x3c7c','0x3c80']:self.assertIn(f'mov dword ptr [esi + {at}], ebx',ctor)
  self.assertLess(ctor.index('mov dword ptr [esi + 0x3c78], eax'),ctor.index('mov dword ptr [esi], 0x100054f8'))
  dtor=self.asm(0x1300,438);self.assertIn('sub esp, 0x104',dtor)
  self.assertLess(dtor.index('mov eax, dword ptr [esi + 0x3c78]'),dtor.index('mov ecx, dword ptr [esi + 0x3c60]'))
  self.assertIn('mov dword ptr [esi + 0x3c78], 0',dtor)
  wrapper=self.asm(0x12d0,43);self.assertLess(wrapper.index('call 0x10001300'),wrapper.index('lea ecx, [esi + 0x3cb0]'))
 def test_original_beep_writer_and_reader_use_different_exact_keys(self):
  self.assertEqual(self.pe.get_data(0x76b0,16).split(b'\0')[0],b"%s %d's Beep")
  self.assertEqual(self.pe.get_data(0x76c0,16).split(b'\0')[0],b"%d's Beep")
  saved=self.asm(0x1300,438);loaded=self.asm(0x14e0,375)
  self.assertIn('push 0x100076b0',saved);self.assertIn('lea ecx, [esi + 0x3696]',saved)
  self.assertIn('push 0x100076c0',loaded);self.assertIn('lea edx, [esi + 0x3c74]',loaded)
  self.assertIn('movsx eax, word ptr [esi + 0x3694]',saved);self.assertIn('movsx eax, word ptr [esi + 0x3694]',loaded)
 def test_constant_speed_alignment_and_physics_read_actual_shell_rectangle(self):
  self.assertEqual(struct.unpack('<d',self.pe.get_data(0x5808,8))[0],10)
  self.assertEqual(self.asm(0x12a0,7),['fld qword ptr [0x10005808]','ret '])
  alignment=self.asm(0x12b0,32);self.assertIn('mov byte ptr [ecx + 0x3c9c], 0',alignment)
  physics=self.asm(0x1660,233)
  self.assertIn('mov ebp, dword ptr [eax + 0x2ac]',physics)
  self.assertIn('mov ecx, dword ptr [eax + 0x2b4]',physics)
  self.assertIn('mov edx, dword ptr [eax + 0x2b8]',physics)
  self.assertIn('call dword ptr [ebx + 0xc4]',physics)

 def d(self,a):return struct.unpack('<d',self.pe.get_data(a,8))[0]
 def table(self,a,n):return list(struct.unpack(f'<{n}I',self.pe.get_data(a,n*4)))
 def text(self,a):return self.pe.get_data(a-0x10000000,16).split(b'\0')[0].decode()
 def test_run_update_base_goal_switches_and_ramp_targets(self):
  body=self.asm(0x1750,4108)
  self.assertEqual(self.imports[0x100053a0],0x4a7670);self.assertEqual(body[9],'call dword ptr [0x100053a0]')
  self.assertLess(body.index('call dword ptr [0x100053a0]'),body.index('call dword ptr [eax + 0x21c]'))
  self.assertEqual([self.d(a) for a in (0x5810,0x5818,0x5468,0x5470,0x5478)],[0,0.5,10,10,20])
  self.assertEqual(self.table(0x270c,6),[0x100017e7,0x10001881,0x100019d4,0x10001a7f,0x10001930,0x100017e7])
  self.assertEqual(self.table(0x2724,6),[0x10001b80,0x10001ef5,0x10001ef5,0x10001ef5,0x10001c98,0x10001dfd])
  self.assertEqual(self.table(0x273c,4),[0x10001d7c,0x10001d93,0x10001daa,0x10001dc1])
  self.assertEqual(self.table(0x274c,4),[0x10002241,0x10002256,0x1000226b,0x1000227a])
  # Goals 1-3 call BumpLove (+2f8) while the film plays; goals 0, 4 and 5 only ramp.
  for a in (0x1886,0x19d9,0x1a84):self.assertRegex(self.asm(a,6)[0],r'call dword ptr \[e[ad]x \+ 0x2f8\]')
  rev=self.asm(0x19df,0x62);self.assertEqual(rev[:2],['fld qword ptr [0x10005470]','fchs '])
  # Below the reverse target the original also computes 10+speed and adds it (unreachable).
  self.assertEqual(self.asm(0x1a41,0xc),['fld qword ptr [0x10005470]','fadd qword ptr [esi + 0x858]'])
  for name,table in [('Grabbed',0x7144),('Dropped',0x7154),('Resting',0x7164),('Driving',0x7174),('Beeping',0x7184)]:
   self.assertEqual([self.text(x) for x in self.table(table,4)],[name+d for d in ('SE','SW','NW','NE')])
  self.assertEqual(self.pe.get_data(0x76cc,96).split(b'\0')[:8],[b'TurningNENW',b'TurningNESE',b'TurningNWSW',b'TurningNWNE',b'TurningSWSE',b'TurningSWNW',b'TurningSENE',b'TurningSESW'])
  self.assertEqual(self.asm(0x1d7c,0x17),['mov eax, dword ptr [esi + 0x83c]','cmp eax, 1','mov eax, 0x10007720','je 0x10001dd5','mov eax, 0x10007714','jmp 0x10001dd5'])
  self.assertEqual(self.asm(0x1dde,0x1f),['mov edx, dword ptr [esi + 0x83c]','mov dword ptr [esi + 0x838], edx','mov byte ptr [esi + 0x854], 1','mov byte ptr [esi + 0x86c], 1','jmp 0x10001efc'])
 def test_run_update_next_goal_turn_target_horn_and_engine(self):
  nxt=self.asm(0x1f2a,0x14b)
  self.assertLess(nxt.index('call dword ptr [eax + 0x2fc]'),nxt.index('call dword ptr [edx + 0x2f0]'));self.assertLess(nxt.index('call dword ptr [edx + 0x2f0]'),nxt.index('call dword ptr [0x1000500c]'))
  self.assertEqual([self.imports[a] for a in (0x10005394,0x10005398,0x1000539c,0x10005354,0x10005380)],[0x4cefd0,0x4eace0,0x4351a0,0x435b00,0x4783f0])
  turn=self.asm(0x1fd6,0x4e);self.assertEqual(turn[2:6],['and eax, 0x80000001','jns 0x10001fe7','dec eax','or eax, 0xfffffffe']);self.assertIn('push 6',turn);self.assertIn('mov eax, 3',turn)
  horn=self.asm(0x2075,0x8b);self.assertIn('mov dx, word ptr [edx + 0x112]',horn);self.assertIn('add ecx, 0x13',horn);self.assertIn('cmp dword ptr [esi + 0x844], 0xb',horn);self.assertIn('mov edi, 9',horn);self.assertIn('mov edi, 6',horn);self.assertIn('mov cl, byte ptr [eax + 0x2b]',horn)
  engine=self.asm(0x2100,0xe7)
  for x in ['add eax, 0x11','mov dword ptr [esi + 0x878], 0x10','add eax, 0xf','mov dword ptr [esi + 0x878], 0x12','add eax, 0xd','mov byte ptr [esi + 0x876], 1','mov byte ptr [esi + 0x876], 0']:self.assertIn(x,engine)
 def test_run_update_drive_clip_and_reverse_plan(self):
  drive=self.asm(0x21e7,0x524)
  self.assertEqual(drive.count('call 0x100039b4'),4)
  for x in ['call dword ptr [eax + 0x34]','call dword ptr [edx + 0x4c]','call dword ptr [edx + 0xf0]','call dword ptr [edx + 0x1e0]','call dword ptr [eax + 0xbc]','call dword ptr [eax + 0x2c]','call dword ptr [0x10005354]','push 1']:self.assertIn(x,drive)
  self.assertLess(drive.index('call dword ptr [edx + 0x4c]'),drive.index('call dword ptr [edx + 0xf0]'))
  self.assertLess(drive.index('call dword ptr [eax + 0x2c]'),drive.index('mov eax, dword ptr [esi + 0x860]'))
  self.assertEqual([x for x in drive if x.startswith('mov dword ptr [eax], ') and x not in('mov dword ptr [eax], 0','mov dword ptr [eax], ecx')],['mov dword ptr [eax], 5','mov dword ptr [eax], edx','mov dword ptr [eax], 4'])
  self.assertIn('mov dword ptr [esi + 0x840], 0xffffffff',drive);self.assertIn('add edx, 0xa',drive);self.assertEqual(drive[-10:-7],['mov eax, dword ptr [ebp]','mov ecx, ebp','call dword ptr [eax + 0x1f8]'])
 def test_bump_love_cooldown_query_pets_toys_and_plan(self):
  b=self.asm(0x2d60,1264)
  self.assertEqual([self.imports[a] for a in (0x100053c4,0x100053bc,0x100053c0,0x100053e0)],[0x40d1b0,0x490bc0,0x4aca60,0x4c0c90])
  self.assertIn('mov eax, dword ptr [edi + 0x3c98]',b);self.assertIn('mov dword ptr [edi + 0x3c98], 0x14',b)
  q=b.index('call 0x100036d0');self.assertEqual(b[q-8:q],['push esi','push 8','lea edx, [esp + 0x38]','mov ecx, dword ptr [ecx + 0x10]','push eax','push edx','push ecx','mov byte ptr [esp + 0x6c], 1'])
  for x in ['add ebp, 0x14','sub ebx, 0x14','add ecx, 0x28','sub eax, 0x14','mov eax, dword ptr [eax + 0x368]','mov ecx, 0x14','call dword ptr [edx + 0x424]','call dword ptr [edx + 0x310]','push 0x1e','push 9','push 0x28','call dword ptr [edx + 0x2b8]','push 0x26','call dword ptr [ebx + 0x790]','call dword ptr [edx + 0x20]','push 8','call dword ptr [edx + 0x18c]','cmp eax, 0x64','call dword ptr [0x100053c0]','fadd st(0), st(0)','push 0x32','push -0x32','fmul qword ptr [0x10005820]','call dword ptr [eax + 0x260]','call dword ptr [edx + 0x29c]','call dword ptr [edx + 0x274]','call dword ptr [0x10005114]','mov byte ptr [edi + 0x3cac]' if False else 'mov al, byte ptr [edi + 0x3cac]']:self.assertIn(x,b,x)
  self.assertLess(b.index('call dword ptr [edx + 0x29c]'),b.index('call dword ptr [edx + 0x274]'));self.assertLess(b.index('call dword ptr [edx + 0x274]'),b.index('mov eax, dword ptr [edi + 0x3c90]'))
  self.assertEqual(self.table(0x3240,4),[0x10003011,0x10003023,0x10003035,0x10003047])
  self.assertEqual([self.d(a) for a in (0x5840,0x5838,0x5830,0x5828,0x5820)],[0.25,0.75,-0.75,-0.25,0.01])
  for a,c in [(0x3011,0x5840),(0x3023,0x5838),(0x3035,0x5830),(0x3047,0x5828)]:self.assertEqual(self.asm(a,12),['fld qword ptr [0x10007788]',f'fmul qword ptr [0x{0x10000000+c:x}]'])
  self.assertEqual(self.asm(0x1000,0x16)[:4],['mov eax, dword ptr [0x10005450]','mov ecx, dword ptr [0x10005454]','mov dword ptr [0x10007788], eax','mov dword ptr [0x1000778c], ecx']);self.assertEqual(self.d(0x5450),math.pi)
  self.assertIn('call dword ptr [0x10005358]',b[b.index('mov dword ptr [esp + 0x58], 0xffffffff'):])
  rand2=[f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.exe.get_data(0x490bc0-0x400000,0x29),0x490bc0)];self.assertEqual(rand2[12:18],['sar eax, 2','cdq ','inc esi','idiv esi','mov eax, edx','add eax, edi'])
 def test_module_smart_pointer_and_alpo_list_helpers(self):
  self.assertEqual(self.table(0x584c,4),[0x10003430,0x10003b7e,0x10003490,0x10003420])
  self.assertEqual(self.pe.get_data(0x3430,0x2f)[:0x23],self.exe.get_data(0x6470,0x23));self.assertEqual(self.asm(0x3420,1),['ret '])
  helper=self.asm(0x36d0,0x169);self.assertIn('call dword ptr [0x100053e0]',helper);self.assertIn('test al, 0x10',helper)
  grow=self.asm(0x3630,0x37);self.assertIn('shl eax, 1',grow);self.assertIn('mov dword ptr [esp], 1',grow)
 def test_new_hold_point_slot_is_unreachable(self):
  # ToySprite's table ends at +2e8: the module's non-const GetHoldPoint lands in a new +2ec slot, while +3c keeps AlpoSprite 4a8180.
  self.assertEqual(struct.unpack('<I',self.exe.get_data(0x5ab954+0x2ec-0x400000,4))[0],0)
  address=struct.unpack('<I',self.pe.get_data(0x54f8+0x3c,4))[0];thunk=self.pe.get_data(address-0x10000000,6)
  self.assertEqual(self.imports[struct.unpack('<I',thunk[2:])[0]] if thunk[:2]==b'\xff\x25' else address,0x4a8180)
  self.assertFalse(any('+ 0x2ec]' in x for x in self.asm(0x1000,0x31d2)))
 def test_user_goal_reads_non_testing_key_state(self):
  self.assertEqual(self.imports[0x100053ac],0x441800)
  names={i.address:i.name.decode() for m in self.exe.DIRECTORY_ENTRY_IMPORT for i in m.imports if i.name}
  body=[f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.exe.get_data(0x441800-0x400000,0x39),0x441800)]
  self.assertEqual(body[3],'test ah, 0x80');self.assertEqual(body[-2:],['pop esi','sete al'] if body[-1]!='ret ' else body[-2:])
  calls=[names[int(x.split('[')[1].rstrip(']'),16)] for x in body if x.startswith('call dword ptr [0x')]
  self.assertEqual(calls,['GetAsyncKeyState','GetForegroundWindow','GetWindowThreadProcessId','GetCurrentThreadId'])
  self.assertEqual([x for x in self.asm(0x3250,62) if x.startswith('push ')],['push esi','push 0x26','push 0x28','push 0x25','push 0x27'])
if __name__=='__main__':unittest.main()
