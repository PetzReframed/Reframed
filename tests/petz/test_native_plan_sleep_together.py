import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class SleepTogetherPlanEvidence(unittest.TestCase):
 def test_full_body_all_handlers_and_native_capture_order(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(struct.unpack('<I',r(0x5bef5c,4))[0],0x568150)
  raw=r(0x568150,1711);self.assertEqual(hashlib.sha256(raw).hexdigest(),'8c3b675c77dbf7f591863d0778b01325948ee1b9a21fb56bc6636e57bc1027ef')
  table=r(0x568800,117);self.assertEqual(hashlib.sha256(table).hexdigest(),'6fef538a3698947fb3fc085b77968094101c38ba364764ddf3aad356401ee8c2')
  handlers=struct.unpack('<15I',table[:60]);mapping={0:0,2:1,4:2,7:3,8:4,9:5,12:6,24:7,28:6,40:8,44:9,45:10,48:11,51:12,52:13,53:5,56:6};self.assertEqual(list(table[60:]),[mapping.get(i,14)for i in range(57)])
  self.assertEqual(handlers,(0x5681f8,0x56829a,0x5682d7,0x5682f4,0x568313,0x568771,0x5687a0,0x5684ae,0x5684dd,0x5684ff,0x56854a,0x568559,0x568756,0x568766,0x56841b))
  d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32);c={i.address:(i.mnemonic,i.op_str)for i in d.disasm(raw,0x568150)}
  for a,w in {0x568165:('sub','esp, 0x168'),0x5681a8:('mov','eax, dword ptr [edi + 0x28]'),0x5681b8:('push','0x28'),0x568211:('mov','ebp, dword ptr [esi + 0x3e04]'),0x56824c:('mov','ebx, dword ptr [0x66a820]'),0x5682ab:('cmp','eax, 0x20'),0x568330:('mov','ecx, dword ptr [edi + 0x2c]'),0x568365:('mov','edx, dword ptr [ebx + 0x38]'),0x56836d:('push','0x57'),0x56839a:('mov','dword ptr [esp + 0x180], 0xffffffff'),0x5683b5:('call','0x500900'),0x56854a:('cmp','dword ptr [edi + 0x40], 5'),0x568575:('cmp','edx, 0x32'),0x56867d:('mov','dword ptr [esp + 0x1c], ecx'),0x568695:('call','dword ptr [ebx + 0xf8]'),0x5686cd:('call','dword ptr [ebx + 0x3e0]'),0x56872f:('mov','ebx, dword ptr [esi]'),0x56874b:('call','dword ptr [ebx + 0x654]')}.items():self.assertEqual(c[a],w)
 def test_exact_exception_landing_and_range_algorithm(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(r(0x5a3b80,22)).hexdigest(),'df2731a8fbcd10fb48900c9b81f450d769934a969866477a0e32873162303d2f')
  d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32);c={i.address:(i.mnemonic,i.op_str)for i in d.disasm(r(0x490bc0,64),0x490bc0)}
  self.assertEqual(hashlib.sha256(r(0x4d2690,194)).hexdigest(),'30e650caa3dcbc8412a3c104b538449f4d458c06d908d05a12ba0c04610587d1')
  self.assertEqual(hashlib.sha256(r(0x490bc0,64)).hexdigest(),'7107617ab51b4c11c84bd1e5ce64593582c9292041fd2aa896bd55d04bc5f749')

  self.assertEqual(hashlib.sha256(r(0x4f3e30,38)).hexdigest(),'f5c1580cdeec363c93609ed0054b0ab36943614a36d97ce409f59bd2626bbb3a')
