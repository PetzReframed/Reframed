import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class RunawayFlirtPlanEvidence(unittest.TestCase):
 def test_complete_body_map_and_exception_scopes(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(struct.unpack('<I',r(0x5beefc,4))[0],0x566130)
  raw=r(0x566130,1653);self.assertEqual(hashlib.sha256(raw).hexdigest(),'c8286952e40944d76d333bcdb683520b25acd99ca4dd0f8dc71b227ccb2a37e4')
  tables=r(0x5667a8,113);self.assertEqual(hashlib.sha256(tables).hexdigest(),'7c4be1b908e400945f7f8566d1abe6962b1c8e76fefbff6edd3e81822bb39b86')
  handlers=struct.unpack('<17I',tables[:68]);mapping={0:0,4:1,5:2,8:3,12:4,14:5,16:6,20:7,22:8,24:9,28:10,32:11,36:12,38:13,40:14,44:15};self.assertEqual(list(tables[68:]),[mapping.get(i,16)for i in range(45)]);self.assertEqual(handlers[-1],0x5665d4)
  self.assertEqual(hashlib.sha256(r(0x5a3b30,33)).hexdigest(),'46a9162f77c79abc0ab8be98907e7db225bea70fd8b9a9d8248c474f8c811cd4')
  d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32);c={i.address:(i.mnemonic,i.op_str)for i in d.disasm(raw,0x566130)}
  for a,w in {0x566145:('sub','esp, 0x15c'),0x566182:('mov','dword ptr [esp + 0x18], ecx'),0x5661ac:('mov','ebp, dword ptr [eax + 0x3d50]'),0x5661e6:('mov','eax, dword ptr [ebx + 0x38]'),0x5661f0:('mov','dword ptr [esp + 0x1a8], 0xffffffff'),0x56621b:('mov','dword ptr [esp + 0x174], 0xffffffff'),0x566236:('call','0x500900'),0x5662aa:('lea','ecx, [eax + eax*2]'),0x566460:('mov','edx, dword ptr [esi]'),0x56648a:('cmp','dword ptr [edi + 0x58], 2'),0x5664a5:('cmp','edx, 0x28'),0x566600:('jle','0x56674f'),0x5666de:('inc','dword ptr [edi + 0x58]'),0x566701:('cmp','edx, 0x19')}.items():self.assertEqual(c[a],w)
 def test_existing_goal_normal_retirement_and_pause_entry_bodies(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(hashlib.sha256(r(0x500900,128)).hexdigest(),'027a9d2426c0c0740ed8ccb6a7243f2757662449582d28a34e03e2abaefb9936')
  self.assertEqual(hashlib.sha256(r(0x51aaf0,92)).hexdigest(),'41ad5720d39612d0a40b985678a863f62a6ce3bbe98e1ab302534616f916b876')
  for table in[0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',r(table+0x690,4))[0],0x4f4290)
