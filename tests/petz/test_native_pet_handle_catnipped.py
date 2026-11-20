import hashlib, os, struct, unittest
from pathlib import Path
import capstone, pefile

# PetSprite::HandleCatnipped (Pet+510, 51f0d0..51f768), its two callers and the
# callees the port reaches. See web/petz/native-pet-handle-catnipped.js.
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'original executable required')
class PetHandleCatnippedEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.pe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
 def data(self, start, end):
  return self.pe.get_data(start - 0x400000, end - start)
 def dword(self, address):
  return struct.unpack('<I', self.data(address, address + 4))[0]
 def code(self, start, end):
  return {i.address:(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(self.data(start,end),start)}
 def expect(self, code, rows):
  for address,instruction in rows.items():self.assertEqual(code[address],instruction,hex(address))
 def test_complete_body_jump_table_and_exception_map(self):
  self.assertEqual(hashlib.sha256(self.data(0x51f0d0,0x51f768)).hexdigest(),'9491a0ab44fa0144f3f5d8ab3f4d41f4ef716cf6edc52ac883c182ff93eba676')
  # PickState - 1 in 0..5: states 1..6; anything else (-1 and 0 included) takes the default.
  self.assertEqual(struct.unpack('<6I',self.data(0x51f768,0x51f780)),(0x51f173,0x51f336,0x51f425,0x51f537,0x51f648,0x51f65c))
  code=self.code(0x51f0d0,0x51f768)
  self.expect(code,{0x51f0d8:('push','0x5a097d'),0x51f0e5:('sub','esp, 0x528'),0x51f333:('ret','4'),
   0x51f166:('dec','eax'),0x51f167:('cmp','eax, 5'),0x51f16a:('ja','0x51f17a'),0x51f16c:('jmp','dword ptr [eax*4 + 0x51f768]')})
  self.assertEqual(self.code(0x5a097d,0x5a0987)[0x5a097d],('mov','eax, 0x5e5358'))
  self.assertEqual(struct.unpack('<3I',self.data(0x5e5358,0x5e5364)),(0x19930520,29,0x5e5378))
  self.assertEqual(struct.unpack('<iI',self.data(0x5e5378,0x5e5380)),(-1,0x5a0820)) # state 0: the DataValue
 def test_prologue_history_foley_and_attitude38(self):
  code=self.code(0x51f0d0,0x51f17a)
  self.expect(code,{0x51f0f0:('push','0x3c'),0x51f0f2:('push','4'),0x51f0f6:('mov','edi, dword ptr [esi + 0x4b64]'),0x51f0fc:('push','esi'),
   0x51f0fd:('call','dword ptr [eax + 0x72c]'),0x51f103:('mov','ecx, dword ptr [edi + 0x5bb78]'),0x51f109:('push','eax'),
   0x51f10a:('push','0x4341544e'),0x51f10f:('call','0x4ee5a0'), # Record(history, 'CATN', +72c(this,4), 60)
   0x51f114:('mov','ecx, dword ptr [esi + 0x3f34]'),0x51f11e:('je','0x51f12c'),0x51f122:('push','-1'),0x51f124:('push','5'),
   0x51f126:('call','dword ptr [edx + 0x2a8]'),0x51f133:('call','0x4be090'),0x51f142:('push','0x26'),
   0x51f146:('mov','dword ptr [esp + 0x544], ebx'),0x51f14d:('call','dword ptr [edx + 0x2ec]'),0x51f155:('call','0x5303e0'),
   0x51f161:('call','0x4bdc90'),0x51f173:('mov','byte ptr [esi + 0x3e35], 1')})
 def test_default_goal_after_states_1_2_5_and_unlisted(self):
  code=self.code(0x51f17a,0x51f336)
  self.expect(code,{0x51f17a:('cmp','byte ptr [esp + 0x544], bl'),0x51f181:('jne','0x51f305'),
   0x51f187:('push','-1'),0x51f189:('push','ebx'),0x51f18a:('push','0x12e'),0x51f18f:('call','0x4eace0'),0x51f19e:('call','0x4d3f80'),
   0x51f1ab:('call','0x4eace0'),0x51f1ba:('call','0x4d3f80'),0x51f1bf:('push','0x63'),0x51f1c1:('push','0x18'),0x51f1ce:('call','0x51a460'),
   0x51f1d3:('mov','ecx, dword ptr [esi + 0x3d50]'),0x51f1e4:('call','dword ptr [edx + 0x10]'),0x51f317:('call','0x4be1e0')})
 def test_reactions(self):
  code=self.code(0x51f336,0x51f768)
  # 2: +34(-1,0), +730(this,0,0), goal 86 (1,1,0), then the default.
  self.expect(code,{0x51f33c:('push','ebx'),0x51f33d:('push','-1'),0x51f341:('call','dword ptr [eax + 0x34]'),0x51f346:('push','ebx'),0x51f347:('push','ebx'),
   0x51f348:('push','esi'),0x51f34b:('call','dword ptr [edx + 0x730]'),0x51f351:('push','ebx'),0x51f352:('push','1'),0x51f354:('push','1'),
   0x51f386:('push','0x63'),0x51f388:('push','0x56'),0x51f398:('call','0x51a460'),0x51f3ae:('call','dword ptr [edx + 0x10]'),
   0x51f3e1:('call','0x500900'),0x51f420:('jmp','0x51f17a')})
  # 3: +34(-1,0), +730(this,3,100), +730(this,0,25), +3a0(-1,0x29a), goal 24 (0x198,0,0), return.
  self.expect(code,{0x51f430:('call','dword ptr [edx + 0x34]'),0x51f435:('push','0x64'),0x51f437:('push','3'),0x51f43c:('call','dword ptr [eax + 0x730]'),
   0x51f444:('push','0x19'),0x51f446:('push','ebx'),0x51f44a:('call','dword ptr [edx + 0x730]'),0x51f452:('push','0x29a'),0x51f457:('push','-1'),
   0x51f45b:('call','dword ptr [eax + 0x3a0]'),0x51f461:('push','ebx'),0x51f462:('push','ebx'),0x51f463:('push','0x198'),0x51f498:('push','0x63'),
   0x51f49a:('push','0x18'),0x51f4c0:('call','dword ptr [edx + 0x10]'),0x51f532:('jmp','0x51f305')})
  # 4: +418(this,4,100), goal 61 (-1,-1,-1), return.
  self.expect(code,{0x51f539:('push','0x64'),0x51f53b:('push','4'),0x51f53d:('push','esi'),0x51f540:('call','dword ptr [edx + 0x418]'),
   0x51f546:('push','-1'),0x51f548:('push','-1'),0x51f54a:('push','-1'),0x51f57c:('push','0x63'),0x51f57e:('push','0x3d'),0x51f5a6:('call','dword ptr [edx + 0x10]'),0x51f643:('jmp','0x51f305')})
  # 5: +730(this,5,100), then the default.
  self.expect(code,{0x51f64a:('push','0x64'),0x51f64c:('push','5'),0x51f651:('call','dword ptr [edx + 0x730]'),0x51f657:('jmp','0x51f17a')})
  # 6: goal 46 (-1,-1,-1), return.
  self.expect(code,{0x51f65c:('push','-1'),0x51f65e:('push','-1'),0x51f660:('push','-1'),0x51f692:('push','0x63'),0x51f694:('push','0x2e'),0x51f6b7:('call','dword ptr [edx + 0x10]'),0x51f763:('jmp','0x51f305')})
  # One AddGoal per reaction 2, 3, 4 and 6; the default's is before 51f336.
  self.assertEqual(sorted(a for a,(m,o) in code.items() if m=='call' and o.endswith('+ 0x10]')),[0x51f3ae,0x51f4c0,0x51f5a6,0x51f6b7])
 def test_callers_pass_zero_from_runupdate_and_one_from_locomotion(self):
  code=self.code(0x4d2f46,0x4d2f63)
  self.expect(code,{0x4d2f46:('mov','al, byte ptr [edi + 0xaa4]'),0x4d2f50:('mov','byte ptr [edi + 0xaa4], 0'),0x4d2f59:('push','0'),0x4d2f5d:('call','dword ptr [edx + 0x510]')})
  code=self.code(0x525eac,0x525f42)
  self.expect(code,{0x525ebc:('push','0x26'),0x525ed3:('call','0x5303e0'),0x525edc:('call','0x4bdc90'),0x525ef6:('cmp','edx, 0x32'),0x525efd:('push','1'),0x525f01:('call','dword ptr [edx + 0x510]'),
   0x525f09:('mov','dword ptr [esi + 0x3dc0], 0x12f'),0x525f13:('mov','ecx, dword ptr [esi + 0x3f34]'),0x525f23:('call','dword ptr [eax + 0x2a8]'),
   0x525eb0:('call','0x4be090'),0x525ecb:('call','dword ptr [eax + 0x2ec]'),0x525ee1:('test','eax, eax'),0x525ee3:('je','0x525f09'),0x525ee5:('call','dword ptr [0x5a73a8]'),
   0x525eeb:('sar','eax, 2'),0x525eef:('mov','ecx, 0x64'),0x525ef9:('jge','0x525f09'),0x525f07:('jmp','0x525f29'),0x525f1f:('push','-1'),0x525f21:('push','5'),
   0x525f38:('call','0x4be1e0'),0x525f3d:('jmp','0x52665f')})
  # The roll that leads there: rand%100 < biorhythm 4 / 4 and local +3c == 1, else 525f42 (+3d72); turning also skips to 52665f.
  code=self.code(0x525e53,0x525eac)
  self.expect(code,{0x525e53:('mov','dword ptr [esi + 0x3dc0], 0x35'),0x525e5d:('jmp','0x52665f'),0x525e6e:('mov','eax, dword ptr [ecx + 0xb0]'),0x525e85:('sar','edi, 2'),
   0x525e99:('cmp','edx, edi'),0x525e9b:('jge','0x525f42'),0x525ea1:('cmp','dword ptr [esp + 0x3c], 1'),0x525ea6:('jne','0x525f42')})
 def test_pet_and_goal_manager_slots_and_reached_bodies(self):
  for table in (0x5b7e28,0x5b88c0,0x5b92d8):
   self.assertEqual({slot:self.dword(table+slot) for slot in (0x510,0x72c,0x730,0x2ec,0x3a0,0x418)},
    {0x510:0x51f0d0,0x72c:0x4f5c70,0x730:0x4f5cb0,0x2ec:0x4cfde0,0x3a0:0x4b6ee0,0x418:0x4b8d20})
  self.assertEqual((self.dword(0x5bf1ec+0x10),self.dword(0x5bf1ec+0x34)),(0x51b7c0,0x51bfe0))
  self.assertEqual(self.data(0x4b8d20,0x4b8d23),bytes.fromhex('c20c00')) # DecrementTraitValue3: inert
  self.assertEqual(self.data(0x4cfde0,0x4cfde7),bytes.fromhex('8b81443d0000c3')) # GetPersonality: +3d44
  self.assertEqual(self.data(0x4be1e0,0x4be1e7),bytes.fromhex('c70188685b00c3'))
  code=self.code(0x4be090,0x4be0c3)
  self.expect(code,{0x4be094:('mov','dword ptr [eax + 0xc], 0x64'),0x4be09b:('mov','byte ptr [eax + 0x10], 1'),0x4be0a5:('mov','dword ptr [eax + 4], 0xffffffff'),
   0x4be0b2:('mov','dword ptr [eax + 0x18], 0x3c'),0x4be0bc:('mov','dword ptr [eax], 0x5b68a0')})
  code=self.code(0x4bdc90,0x4bdcae)
  self.expect(code,{0x4bdc93:('cmp','edx, -1'),0x4bdca2:('test','cl, dl'),0x4bdca6:('shl','ecx, 1'),0x4bdca9:('test','ecx, edx'),0x4bdcab:('je','0x4bdca6')})
  code=self.code(0x5303e0,0x530408)
  self.expect(code,{0x5303e3:('mov','ecx, dword ptr [eax + 0x4b64]'),0x5303ed:('shl','eax, 5'),0x5303f0:('mov','edx, dword ptr [ecx + 0x5bb80]'),0x530400:('call','0x4be340')})
  # 500900 unlinks PlanToken +e4/+d0/+c0 (called on plan+0x50), as the inlined destructors do.
  code=self.code(0x500900,0x50097e)
  self.expect(code,{0x500906:('lea','eax, [ecx + 0x94]'),0x500932:('lea','eax, [ecx + 0x80]'),0x500957:('lea','eax, [ecx + 0x70]')})
 def test_all32_breed_modules_import_the_exe_bodies(self):
  from tests.petz.test_native_breed_startup_values import NativeBreedStartupValuesTests
  NativeBreedStartupValuesTests.setUpClass();audit=NativeBreedStartupValuesTests();count=0
  for row,p,_ in audit.modules():
   imports={s.address:s.ordinal for d in p.DIRECTORY_ENTRY_IMPORT for s in d.imports}
   for slot,target in [(0x510,0x51f0d0),(0x72c,0x4f5c70),(0x730,0x4f5cb0),(0x2ec,0x4cfde0),(0x3a0,0x4b6ee0),(0x418,0x4b8d20)]:
    address=struct.unpack('<I',p.get_data(row['vtableRva']+slot,4))[0];code=p.get_data(address-0x10000000,6)
    self.assertEqual(code[:2],b'\xff\x25',(row['name'],hex(slot)));self.assertEqual(audit.exports[imports[struct.unpack('<I',code[2:])[0]]][1],target)
   count+=1
  self.assertEqual(count,32)

if __name__ == '__main__':
 unittest.main()
