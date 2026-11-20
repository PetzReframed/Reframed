"""Complete original Wild West Pump assembly, including Drinkable and persistence."""
import hashlib,os,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
BODIES={5200:(321,'48a7f83bf413deb312056afb6465ee3134b2cbccd1b172cc4e5b4fcb62d0ab07'),5536:(429,'1a1ac25d88847c3fce0125f904a4acbd9701b57278906c075e74fb1af11ed772'),5968:(339,'279b6a5875021b10c0ce9766bd83277ebde81486d3f926b3bbf9da77e7a4d725'),6320:(61,'7f441df785935287d051d5f6c3ecbf9f6bd781575e7bce924197fec3834f51f0'),6384:(413,'0aab218d17b57c47651077adb031b3b68e735475b6b8061f1ef34638d0cece9a'),6800:(149,'6993257e20a7701e131ff3f1297c8882d4891f67c290170d40bd384d39531203'),6960:(142,'ceae0485a78b2a95dc66cffaa986302992427fa7a2154aecd3061db02ae4d7da'),7104:(25,'84cf34daffc63bec3710fcda74f0839077bd6ac86ea0cac2fdf90272c19b8696'),7136:(136,'501f6c06865a7c60f705b9bf573b106ff69ca2569dc61f82c1bb5356708ae5e6'),7280:(176,'14e2825107774d357c90c4ed32c1eeccb4e94932ad388ec532fb290b69d32dc2'),7456:(233,'4c424df53fe3e18b4a114b99a7f143ad2d232b86556c970bf2b5bbf2b62ab44f'),7696:(122,'6ccf43a94afb2d2525731af24850a5af4dc50882c9eb41301e5648b84a3f9a30'),7824:(322,'bfcecd9f26925558ed39bfdcf46e57c3c26fddedc86bfd99d568d99e2b4382f7'),8176:(134,'544393dc178cb9780ba4b53ff645f4f3cff98250e19cdfd6c97db31d5ce6251f'),8320:(205,'0c44ef9950a9d2aeab898acbe02c4900867924e06870f3c8c095a97f6b6de83d'),8528:(83,'72e9dad3038f9230c6f481c5b1ad47dfd4de4a225f60604649953da906d4002e'),8624:(100,'ac0fd5dd4b2781dd3f08431fd47a864f2feb78db1b35ce0645c6ea694258933c'),8736:(64,'27f91a0671b47946752ca08c11601a7112352f167d2905222497cff7949bc18f'),8800:(286,'4f23ea5a93b57188116600aee9e09264f62ebb4a95454e9e9ab155d430686acb'),9088:(61,'39e92362bfeb045debb8fde55d6b90685792d8c0b3434c0d749b4a63b7b93ebb'),9152:(347,'73344f5a4701eefde2743cb74d0fc590a8ec04994d23c214eb6f266992a6593c'),9504:(1750,'39f027af2235177027d30b2b590283e9fba35db030eb02cfa1787608e26eb14b'),11264:(61,'5e9fad9d7ba8f459e5246141daaabc516e942a6e99690055527e4bbd40254d63'),11328:(61,'9d88e986ba36cd19e75b2772669dba08120d22b329fee128dbbdc412f957f78d'),11392:(20,'a2c41dd0fb11bc5af88625046cf0a8f5035dce84cee9d6d6d944e40b9574d6d6'),11424:(20,'a2c41dd0fb11bc5af88625046cf0a8f5035dce84cee9d6d6d944e40b9574d6d6'),11456:(314,'e3f10d1e232a5b1a16554562af2776bc0ba45c03654c3c1975ebd3fec84429d5'),11776:(158,'7b72815b9637b35dd26d883cf3e0ef22a99c5811585d289c49006026efea1339')}
class WildWestPumpSource(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.path=Path(os.environ.get('PETZ_GAME_DIR',r'D:\Others\Petz 5'))/'Resource/Area/Wild West.env'
  if not cls.path.is_file():raise unittest.SkipTest('Original Wild West.env required')
  cls.pe=pefile.PE(str(cls.path));cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def asm(self,r):return [f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.pe.get_data(r,BODIES[r][0]),0x10000000+r)]
 def word(self,r):return struct.unpack('<I',self.pe.get_data(r,4))[0]
 def test_all_complete_bodies_and_module(self):
  self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(),'8b32f3148700a9857a1351760fe33fa1d34d44b1f9f3ec67a3bfc225bac2018c')
  for r,(n,d) in BODIES.items():
   with self.subTest(rva=hex(r)):
    self.assertEqual(hashlib.sha256(self.pe.get_data(r,n)).hexdigest(),d);self.assertEqual(list(self.md.disasm(self.pe.get_data(r,n),0x10000000+r))[-1].mnemonic,'ret')
 def test_exact_tables_heads_and_drinkable_interface(self):
  for table,slot,r in [(0x9dc8,0,0x2380),(0x9d94,8,0x2e00),(0xa448,0,0x2c00),(0xa414,0,0x15a0),(0x9a64,0,0x18b0),(0x9a30,8,0x1d20),(0x9a64,0x74,0x1e10),(0x9a64,0x258,0x1b30),(0x9a64,0x2d8,0x1c70),(0xa108,0,0x2c40),(0x9a14,0,0x1be0),(0x9a14,4,0x1bc0)]:self.assertEqual(self.word(table+slot),0x10000000+r)
  for vb,head in [(0xa0a8,0x3c78),(0x9d54,0x3c78),(0xa728,0x3c68),(0xa3e8,0x3c68)]:self.assertEqual(struct.unpack('<ii',self.pe.get_data(vb,8)),(-0x130,head-0x130))
  a=self.asm(0x2260);self.assertIn('mov dword ptr [eax + 0x3c6c], 0',a);self.assertFalse(any('0x3c70' in s for s in a))
 def test_pump_actual_three_child_initializers_and_deletion_order(self):
  a=self.asm(0x2520);self.assertIn('sub esp, 0x4c0',a)
  for text in ['call 0x10001450','call 0x10001750','call 0x10001e90','call 0x10002080']:self.assertIn(text,a)
  self.assertEqual(a.count('call dword ptr [0x100093dc]'),3);self.assertEqual(a.count('push 0x3c74'),2)
  d=self.asm(0x23c0);order=[d.index('add ecx, 0x'+f'{x:x}') for x in [0x3c60,0x3c64,0x3c68]];self.assertEqual(order,sorted(order));self.assertIn('call dword ptr [0x10009364]',d)
 def test_persistence_exact_key_eight_bytes_strict_minutes_and_separate_live_clock_reads(self):
  a=self.asm(0x18f0);self.assertEqual(self.pe.get_string_at_rva(0x9648),b"%s %d's Level");self.assertEqual(a.count('call dword ptr [0x10009014]'),3);self.assertEqual(a.count('push 8'),2);self.assertIn('cmp dword ptr [ebp - 0x118], 0x14',a);self.assertIn('jle 0x10001a75',a)
  self.assertEqual(struct.unpack('<dd',self.pe.get_data(0x9d60,16)),(60.0,86400.0));d=self.asm(0x1a90);self.assertLess(d.index('call 0x100018f0'),d.index('call dword ptr [0x10009364]'))
 def test_strokes_sound_root_after_rng_and_drink_animation_no_fabricated_level_decrement(self):
  a=self.asm(0x2cc0);self.assertIn('cmp dword ptr [eax + 0x3c6c], 3',a);self.assertIn('call 0x100021b0',a);self.assertIn('call 0x10001ff0',a)
  self.assertLess(a.index('call dword ptr [0x10009008]'),a.index('mov edx, dword ptr [eax]'))
  d=self.asm(0x1be0);self.assertIn('mov byte ptr [eax + 0x10], 1',d);self.assertFalse(any(s.startswith(('sub ','dec ')) and '[eax + 8]' in s for s in d))
 def test_full_native_unwind_state_tables_and_pending_owner_offsets(self):
  for r,words in [(0xc288,(0xffffffff,0x10007e20)),(0xc2b0,(0xffffffff,0x10007e50)),(0xc2d8,(0xffffffff,0x10007e70)),(0xc300,(0xffffffff,0x10007ea0)),(0xc328,(0xffffffff,0x10007ec0,0,0x10007ece,0xffffffff,0x10007ef2,0xffffffff,0x10007f00,3,0x10007f0e))]:
   self.assertEqual(struct.unpack('<'+str(len(words))+'I',self.pe.get_data(r,len(words)*4)),words)
  for r,offset in [(0x7ec0,0x464),(0x7ef2,0x46c),(0x7f00,0x474)]:
   a=[f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.pe.get_data(r,14),0x10000000+r)];self.assertEqual(a[0],f'mov eax, dword ptr [ebp - 0x{offset:x}]');self.assertIn('call 0x10006ef0',a)
  for r in [0x7e50,0x7ea0]:
   a=[f'{i.mnemonic} {i.op_str}' for i in self.md.disasm(self.pe.get_data(r,9),0x10000000+r)];self.assertIn('call 0x10001280',a)
 def test_four_pump_roots_import_false_on_ledge_eligibility(self):
  exe=pefile.PE(str(self.path.parents[2]/'Petz 5.exe'))
  exports={x.ordinal:exe.OPTIONAL_HEADER.ImageBase+x.address for x in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  imports={x.address:x for dll in self.pe.DIRECTORY_ENTRY_IMPORT for x in dll.imports}
  for root in [0x9dc8,0xa448,0x9a64,0xa108]:
   thunk=self.word(root+0x1e4);self.assertEqual(thunk,0x10007752)
   code=self.pe.get_data(thunk-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25')
   imported=imports[struct.unpack('<I',code[2:])[0]]
   self.assertEqual(exports[imported.ordinal],0x4b2670)
  self.assertEqual(exe.get_data(0xb2670,3),bytes.fromhex('32c0c3'))
 def test_all_nine_required_west_roots_import_exact_alpo_drop_targets_and_geometry(self):
  exe=pefile.PE(str(self.path.parents[2]/'Petz 5.exe'))
  exports={x.ordinal:exe.OPTIONAL_HEADER.ImageBase+x.address for x in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  imports={x.address:x for dll in self.pe.DIRECTORY_ENTRY_IMPORT for x in dll.imports}
  for root in [0x9dc8,0xa448,0x9a64,0xa108,0x96e8,0xa788,0xaac8,0xb170,0xae2c]:
   for slot,target in [(0x28,0x420c10),(0x34,0x48d490),(0x1a4,0x4a7890),(0x1bc,0x4a7bb0)]:
    with self.subTest(root=hex(root),slot=hex(slot)):
     thunk=self.word(root+slot);code=self.pe.get_data(thunk-0x10000000,6);self.assertEqual(code[:2],b'\xff\x25');self.assertEqual(exports[imports[struct.unpack('<I',code[2:])[0]].ordinal],target)
if __name__=='__main__':unittest.main()

class WildWestPumpHostSave(unittest.TestCase):
 def test_world_initialization_host_slot_0x10_is_exe_host_savetoyz(self):
  # 4f21e0 invokes each registry Host's slot 0x10; the native-application world initializer implements it as Host::SaveToyz 4c18d0.
  root=Path(os.environ.get('PETZ_GAME_DIR',r'D:\Others\Petz 5'))
  if not (root/'Resource/Area/Wild West.env').is_file() or not (root/'Petz 5.exe').is_file():raise unittest.SkipTest('Original Petz 5 files required')
  pe=pefile.PE(str(root/'Resource/Area/Wild West.env'));exe=pefile.PE(str(root/'Petz 5.exe'),fast_load=True);exe.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY['IMAGE_DIRECTORY_ENTRY_EXPORT']])
  imports={i.address:i.ordinal for e in pe.DIRECTORY_ENTRY_IMPORT for i in e.imports}
  exports={s.ordinal:(exe.OPTIONAL_HEADER.ImageBase+s.address,s.name) for s in exe.DIRECTORY_ENTRY_EXPORT.symbols}
  for host in [0x9d94,0xa414,0x9a30,0xa0d4]:
   with self.subTest(host=hex(host)):
    thunk=struct.unpack('<I',pe.get_data(host+0x10,4))[0]-0x10000000
    jump=list(Cs(CS_ARCH_X86,CS_MODE_32).disasm(pe.get_data(thunk,6),0x10000000+thunk))[0]
    self.assertEqual(jump.mnemonic,'jmp')
    self.assertEqual(exports[imports[int(jump.op_str.split('[')[1].rstrip(']'),16)]],(0x4c18d0,b'?SaveToyz@Host@@UAEX_N@Z'))
