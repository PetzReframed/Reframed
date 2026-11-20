import unittest,os,hashlib,struct
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original modules required')
class PetEventDispatchEvidence(unittest.TestCase):
 def test_paint_reaction_complete_body_unwind_and_all32_imports(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();audit=NativeBreedStartupValuesTests();e=audit.exe
  self.assertEqual(hashlib.sha256(e.get_data(0x102880,0x192)).hexdigest(),'39f2229a7eb9a52b0f996b326dbd523b6763510f5d671100d4efee15b28c7d6a')
  self.assertEqual(struct.unpack('<8I',e.get_data(0x1e16b0,32)),(0x19930520,2,0x5e16d0,0,0,0,0,0))
  self.assertEqual(list(struct.iter_unpack('<iI',e.get_data(0x1e16d0,16))),[(-1,0x59d370),(-1,0x59d37b)])
  for a,offset,kind,target in [(0x59d370,0x150,'mov',0x4acbf0),(0x59d37b,0x14c,'lea',0x4d2690)]:
   code=list(audit.dis.disasm(e.get_data(a-0x400000,11),a));self.assertEqual([(i.mnemonic,i.op_str)for i in code],[(kind,'ecx, '+('dword ptr 'if kind=='mov'else'')+f'[ebp - {hex(offset)}]'),('jmp',hex(target))])
  asm={i.address:(i.mnemonic,i.op_str)for i in audit.dis.disasm(e.get_data(0x102880,0x192),0x502880)}
  for address,text in {0x502895:('sub','esp, 0x148'),0x5028a6:('cmp','dword ptr [esi + 0x24], edi'),0x5028b2:('cmp','eax, 0xe'),0x5028b7:('cmp','eax, 0x14'),0x5028c1:('mov','byte ptr [edi + 0x4912], 1'),0x5028fd:('push','0x63'),0x5028ff:('push','0x43'),0x502929:('call','dword ptr [edx + 0x10]'),0x502938:('mov','dword ptr [esp + 0x158], 0xffffffff')}.items():self.assertEqual(asm[address],text)
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(e.get_dword_at_rva(table+0x7cc-0x400000),0x502880)
  for row,p,_ in audit.modules():
   imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports};address=p.get_dword_at_rva(row['vtableRva']+0x7cc);code=p.get_data(address-0x10000000,6)
   with self.subTest(module=row['name']):self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],0x502880)

 def test_burst_reaction_body_unwind_and_all32_imports(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();audit=NativeBreedStartupValuesTests();e=audit.exe
  self.assertEqual(hashlib.sha256(e.get_data(0x102010,0x412)).hexdigest(),'abec874f64e4cdf7e6d626ab29dced73b288eaca832d4f8aaee20342d9d8a2e9')
  self.assertEqual(struct.unpack('<8I',e.get_data(0x1e15e0,32)),(0x19930520,8,0x5e1600,0,0,0,0,0))
  self.assertEqual(list(struct.iter_unpack('<iI',e.get_data(0x1e1600,64))),[(-1,a) for a in [0x59d2a0,0x59d2ab,0x59d2b6,0x59d2c1,0x59d2cc,0x59d2d7,0x59d2e2,0x59d2ed]])
  for a,offset,kind in [(0x59d2a0,0x290,'mov'),(0x59d2ab,0x14c,'lea'),(0x59d2b6,0x294,'mov'),(0x59d2c1,0x14c,'lea'),(0x59d2cc,0x294,'mov'),(0x59d2d7,0x14c,'lea'),(0x59d2e2,0x294,'mov'),(0x59d2ed,0x28c,'lea')]:
   code=list(audit.dis.disasm(e.get_data(a-0x400000,11),a));self.assertEqual([(i.mnemonic,i.op_str) for i in code],[(kind,f'ecx, '+('dword ptr ' if kind=='mov' else '')+f'[ebp - {hex(offset)}]'),('jmp','0x4acbf0' if kind=='mov' else '0x4d2690')])
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(e.get_dword_at_rva(table+0x7c0-0x400000),0x502010)
  for row,p,_ in audit.modules():
   imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports};address=p.get_dword_at_rva(row['vtableRva']+0x7c0);code=p.get_data(address-0x10000000,6)
   with self.subTest(module=row['name']):self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],0x502010)

 def test_complete_body_and_all32_slots(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();audit=NativeBreedStartupValuesTests();e=audit.exe
  self.assertEqual(hashlib.sha256(e.get_data(0xffea0,0xa53)).hexdigest(),'c379aa8607826f04f5b70ff06b86bc8b7be5eb599bf0729b7c9dea773e4f844b')
  self.assertEqual(hashlib.sha256(e.get_data(0x17fa20,82)).hexdigest(),'f862cef1e9dfb9aee8c5a23e91e95e4a4231f2eab9bb58cb98a6f620cfb22622')
  self.assertEqual(e.get_data(0x101488,15),bytes.fromhex('8b450483c0d183f8040f87ff080000'))
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',e.get_data(table+0x7b0-0x400000,4))[0],0x501460)
  for row,p,_ in audit.modules():
   imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports};address=struct.unpack('<I',p.get_data(row['vtableRva']+0x794,4))[0];code=p.get_data(address-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],0x4ffea0)
   address=struct.unpack('<I',p.get_data(row['vtableRva']+0x7b0,4))[0];code=p.get_data(address-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],0x501460)

 def test_target_reaction_complete_body_unwind_and_all32_imports(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();audit=NativeBreedStartupValuesTests();e=audit.exe
  self.assertEqual(hashlib.sha256(e.get_data(0x1037f0,0x34d)).hexdigest(),'136c6ec4e48d70701e6161f3de40cc4471e02f56c914af0364553bd5abd89ec3')
  self.assertEqual(hashlib.sha256(e.get_data(0x19d4d0,0x37)).hexdigest(),'1c6d1e41c1edd6f2da72d582a98023dd1c4cb642e1f15aafcdf2e8fb0d846778')
  self.assertEqual(struct.unpack('<10I',e.get_data(0x1e1818,40)),(0xffffffff,0x59d4d0,0,0x59d4db,0xffffffff,0x59d4e6,0xffffffff,0x59d4f1,0xffffffff,0x59d4fc))
  self.assertEqual(e.get_data(0x103f90,17),bytes.fromhex('8b490c8b54240433c03bca0f94c0c20400'))
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:
   for slot,target in [(0x7d8,0x5037f0),(0x414,0x4b8ca0)]:self.assertEqual(struct.unpack('<I',e.get_data(table+slot-0x400000,4))[0],target)
  for row,p,_ in audit.modules():
   imports={symbol.address:symbol.ordinal for directory in p.DIRECTORY_ENTRY_IMPORT for symbol in directory.imports}
   for slot,target in [(0x7d8,0x5037f0),(0x414,0x4b8ca0)]:
    with self.subTest(module=row['name'],slot=slot):
     address=struct.unpack('<I',p.get_data(row['vtableRva']+slot,4))[0];code=p.get_data(address-0x10000000,6)
     self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],target)

 def test_cursor_reaction_complete_body_switch_and_exception_ownership(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();e=NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(e.get_data(0x101460,0x951)).hexdigest(),'3f983254df4cf92457d8a37e292c74f52a5954cd277daf7bf0ce92355b5b1a0b')
  self.assertEqual(struct.unpack('<5I',e.get_data(0x101db4,20)),(0x50149e,0x501d96,0x501702,0x501ae9,0x501bfd))
  self.assertEqual(hashlib.sha256(e.get_data(0x101dd0,16)).hexdigest(),'43cc82e1ce6c2113c5b4fe7f2930d0d64851bcbd36284f102417a0be6191a502')
  self.assertEqual(hashlib.sha256(e.get_data(0x19d1d0,0xaf)).hexdigest(),'4dd1243e7019b05c9b1ae5c91a952a9eee493f49012db09ff2e37305b0b39fa4')
  self.assertEqual(struct.unpack('<8I',e.get_data(0x1e1518,32)),(0x19930520,15,0x5e1538,0,0,0,0,0))
  targets=[0x59d1d0,0x59d1db,0x59d1e6,0x59d1f1,0x59d1fc,0x59d207,0x59d212,0x59d21d,0x59d228,0x59d233,0x59d23e,0x59d249,0x59d254,0x59d25f,0x59d26a]
  states=[0xffffffff]*7+[6]*4+[0xffffffff]*4
  self.assertEqual(struct.unpack('<30I',e.get_data(0x1e1538,120)),tuple(v for pair in zip(states,targets) for v in pair))
  self.assertEqual(e.get_data(0x23b2b0,8),b'Nursery'+bytes([0]))
 def test_familiar_reaction_goal_branch(self):
  # Pet +7d4 50361f: ten goal slots (0x140 apart); a goal 23 whose target +798 accepts
  # while +35c and +330 refuse ends it, as does a self-sent event (+24). Otherwise
  # the sender (+18) then target (+8) references are copied (4ff830) and goal 102
  # at priority 99 (51a460) goes to the manager's +10.
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();e=NativeBreedStartupValuesTests.exe
  self.assertEqual(e.get_data(0x10361f,0xc0).hex(),'33db8b96503d00008b421403c38b48048b781483f91775318b16578bceff929807000084c074228b06578bceff905c03000084c075138b16578bceff923003000084c00f844001000081c34001000081fb800c00007cab3975240f842901000083cfff8d451857575783ec108bcc8964243050e899c1ffff83ec1083c5088bcc8964243c55c784249001000000000000e87cc1ffff6a636a668d4c244c89bc2494010000e8986d01008b8e503d000050c7842464010000010000008b11ff5210')
