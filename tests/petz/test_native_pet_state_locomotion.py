import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class PetStateLocomotionEvidence(unittest.TestCase):
 def test_overlap_avoidance_and_dog_case_read_reuse_one_stack_reference(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe;dis=evidence.NativeBreedStartupValuesTests.dis
  # The port excludes the four saved registers: original ESP+44 is raw+34.
  for lea,call in [(0x5256e6,0x5256eb),(0x5257b8,0x5257c4),(0x526a2d,0x526a32)]:
   instructions={i.address:(i.mnemonic,i.op_str) for i in dis.disasm(exe.get_data(lea-0x400000,call-lea+5),lea)}
   self.assertEqual(instructions[lea],('lea','eax, [esp + 0x44]'))
   self.assertEqual(instructions[call],('call','0x4e0950'))
 def test_avoidance_and_peer_query_share_wide_native_unions(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe;dis=evidence.NativeBreedStartupValuesTests.dis
  code={i.address:(i.mnemonic,i.op_str) for start,size in [(0x525880,58),(0x525a11,160)] for i in dis.disasm(exe.get_data(start-0x400000,size),start)}
  for at,want in {0x525887:('mov','dword ptr [esp + 0x34], eax'),0x5258ab:('lea','eax, [esp + 0x8c]'),0x5258b3:('call','dword ptr [edx + 0x38]'),0x525a11:('lea','eax, [esp + 0x84]'),0x525a1f:('mov','dword ptr [esp + 0x8c], eax'),0x525a2d:('mov','dword ptr [esp + 0x90], 0'),0x525a76:('lea','ecx, [esp + 0x34]'),0x525a7e:('call','dword ptr [edi + 0xf8]')}.items():self.assertEqual(code[at],want)
 def test_floor_clipped_state8_early_return(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  code=exe.get_data(0x525d41-0x400000,0x2b)
  self.assertEqual(hashlib.sha256(code).hexdigest(),'a006eab75a75451b92be1e3c1e1d437f6e722eb515b85bc5827550cf7c6c8a9b')
  instructions={i.address:(i.mnemonic,i.op_str) for i in evidence.NativeBreedStartupValuesTests.dis.disasm(code,0x525d41)}
  for address,expected in {0x525d41:('mov','al, byte ptr [esp + 0x13]'),0x525d54:('call','dword ptr [edx + 0x348]'),0x525d5c:('jne','0x525d6c'),0x525d5e:('push','8'),0x525d62:('call','0x4d32f0'),0x525d67:('jmp','0x5270af')}.items():self.assertEqual(instructions[address],expected)
 def test_case_avoidance_body_captured_rng_and_byte_arithmetic(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  code=exe.get_data(0x525770-0x400000,364)
  self.assertEqual(hashlib.sha256(code).hexdigest(),'a228e8d9b2beccc71b9ce6e1a9b109604d071265f5c1c4632022b741698491ce')
  instructions={i.address:(i.mnemonic,i.op_str) for i in evidence.NativeBreedStartupValuesTests.dis.disasm(code,0x525770)}
  for address,expected in {0x525776:('mov','ebp, dword ptr [0x5a73a8]'),0x525841:('jle','0x52584c'),0x525862:('and','al, 0xc4'),0x525891:('jg','0x525897'),0x5258b6:('mov','edi, dword ptr [esi]'),0x5258d0:('and','al, 0xfe')}.items():self.assertEqual(instructions[address],expected)
 def test_viewport_proxy_target_branch_and_cursor_speed(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  for start,end,digest in [(0x525193,0x525289,'238c05daa20164c75ea8c9b3a99ebb182e81197c2a47e9b513810ca75ea07b93'),(0x525621,0x52563c,'65f3318238288334218c71e722fa635882046bb08ebbb8d88f42610784f1a2e7')]:
   self.assertEqual(hashlib.sha256(exe.get_data(start-0x400000,end-start)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<I',exe.get_data(0x5b64c8+0x27c-0x400000,4))[0],0x420b50)
 def test_relative_turn_transition_branch(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(exe.get_data(0x526688-0x400000,95)).hexdigest(),'48d09da39ec5b361223e82d2537f6c2db8e13e06308d5417e08b653a3c3426d7')
 def test_followup_choice_captures_table_across_breed_getter(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(exe.get_data(0x526eed-0x400000,82)).hexdigest(),'7ca1ef1ed08857d64e8cdf597e38154abc356ddfd04213f85b91d984a592b3ec')
  for address in (0x526e65,0x526ea5):self.assertEqual(exe.get_data(address-0x400000,6),bytes.fromhex('8b1da8735a00'))
  for address in (0x526fdb,0x527002,0x52705a):self.assertEqual(exe.get_data(address-0x400000,2),bytes.fromhex('ffd3'))
 def test_current_goal_vocalization_branch(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(exe.get_data(0x525988-0x400000,93)).hexdigest(),'6e6772268ed1b07f3b14e7dbeca65f5c308326fb2ac371c0cd40830e9ff94c36')

 def test_ordinary_choice_body_and_thresholds(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(exe.get_data(0x525f50-0x400000,1807)).hexdigest(),'8e6aab49f183785e8c21f434fe41ff0bed964300b8b22d5fc75b2c4299ecf595')
  self.assertEqual(struct.unpack('<d',exe.get_data(0x5abc48-0x400000,8))[0],5.0)
  self.assertEqual(exe.get_data(0x4db2b0-0x400000,6).hex(),'b81e000000c3')

 def test_complete_state4_original_body(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(exe.get_data(1199984,8538)).hexdigest(),'bd0c5c8e967a60b2478a82c939129d7f983229b719a574d5b40c957ab0552976')
  self.assertEqual(exe.get_data(0x1bf174,4),bytes.fromhex('704f5200'))

  self.assertEqual(exe.get_data(0x5bbe20+0x27c-0x400000,4),bytes.fromhex('500b4200'))
  self.assertEqual(hashlib.sha256(exe.get_data(0x17e410,44)).hexdigest(),'9ef5f8e1aceb10752427a2cfbcec96c26d0380f9110eb7413a0f595a043ed0b6')
  self.assertEqual(exe.get_data(0xdb210,6),bytes.fromhex('b80c000000c3'))
  self.assertEqual(exe.get_data(0x5b88c0+0x410-0x400000,4),bytes.fromhex('408b4b00'))

 def test_reached_picture_frame_inherited_speed(self):
  import pefile
  from pathlib import Path
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource'/'Toyz'/'Yellow Picture Frame.toy'))
  self.assertEqual(struct.unpack('<I',p.get_data(0x249c+0x27c,4))[0],0x1000177c)
  self.assertEqual(p.get_data(0x177c,6),bytes.fromhex('ff25e8200010'))
  imports={x.address:x.ordinal for lib in p.DIRECTORY_ENTRY_IMPORT for x in lib.imports};self.assertEqual(imports[0x100020e8],4905)
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(next(x.address for x in exe.DIRECTORY_ENTRY_EXPORT.symbols if x.ordinal==4905),0x20b50)
  self.assertEqual(hashlib.sha256(exe.get_data(0x20b50,7)).hexdigest(),'906bc61c464ecb4df5ee4011ef2e725e0f32da09a84de1d053a790ebde1a2575')

 def test_mouse_door_case_lair_exact_target_speed_slots(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  for table in [0x5b7124,0x5bad18,0x5ba5c8,0x5b0ac0]:self.assertEqual(struct.unpack('<I',exe.get_data(table+0x27c-0x400000,4))[0],0x420b50)
  self.assertEqual(exe.get_data(0x20b50,7),bytes.fromhex('dd81d03b0000c3'))

 def test_enchanted_and_haunted_box_inherited_speed(self):
  # Both box modules' root tables (Enchanted Box 65a8, Haunted Box 696c) import ordinal 4905 for +27c:
  # 420b50, fld qword [ecx+3bd0], the speed every Alpo answers.
  import pefile
  from pathlib import Path
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(next(x.address for x in exe.DIRECTORY_ENTRY_EXPORT.symbols if x.ordinal==4905),0x20b50)
  self.assertEqual(exe.get_data(0x20b50,7),bytes.fromhex('dd81d03b0000c3'))
  for name,root in [('Enchanted Box',0x65a8),('Haunted Box',0x696c)]:
   p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Resource'/'Toyz'/(name+'.toy')))
   imports={x.address:x.ordinal for lib in p.DIRECTORY_ENTRY_IMPORT for x in lib.imports}
   thunk=struct.unpack('<I',p.get_data(root+0x27c,4))[0];code=p.get_data(thunk-0x10000000,6)
   self.assertEqual(code[:2],bytes.fromhex('ff25'));self.assertEqual(imports[struct.unpack('<I',code[2:])[0]],4905)

 def test_case_overlap_full_gate_rectangle_and_rng_capture_block(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  read=lambda a,n:exe.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(read(0x52569f,0x119)).hexdigest(),'3b161a35928e0786cf9e86dd2da23b701c7a47993555efde01af988c4b8e75d6')
  self.assertEqual(struct.unpack('<I',read(0x5ba5c8+0x28,4))[0],0x420c10)
  self.assertEqual(read(0x420c10,7),bytes.fromhex('8d8140010000c3'))
  self.assertEqual(read(0x525770,6),bytes.fromhex('8a86c43d0000'))
  self.assertEqual(read(0x525776,6),bytes.fromhex('8b2da8735a00'))
