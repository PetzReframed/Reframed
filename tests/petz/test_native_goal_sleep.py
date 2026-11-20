import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class SleepGoalEvidence(unittest.TestCase):
 def test_complete_body_and_phase_table(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(struct.unpack('<I',r(0x5be898,4))[0],0x54b2f0)
  raw=r(0x54b2f0,1603);self.assertEqual(hashlib.sha256(raw).hexdigest(),'682c565910cc679e9d2d328f73a717c87b143deb637e66f91590f44ea395f468')
  self.assertEqual(struct.unpack('<4I',r(0x54b934,16)),(0x54b6f1,0x54b8c8,0x54b8d1,0x54b911))
  d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32);c={i.address:(i.mnemonic,i.op_str)for i in d.disasm(raw,0x54b2f0)}
  for a,w in {0x54b305:('sub','esp, 0x17c'),0x54b33b:('mov','eax, dword ptr [esi + 0x34]'),0x54b33e:('mov','byte ptr [esi + 0x139], 0'),0x54b3db:('mov','ebp, dword ptr [0x5a73a8]'),0x54b453:('mov','eax, dword ptr [esi + 0x38]'),0x54b45b:('push','0x58'),0x54b49a:('mov','dword ptr [esp + 0x48], eax'),0x54b4aa:('mov','dword ptr [esp + 0x194], 7'),0x54b4d4:('mov','dword ptr [esp + 0x194], ebx'),0x54b5c7:('call','dword ptr [ebx + 0x270]'),0x54b622:('mov','dword ptr [esp + 0x194], 0xffffffff'),0x54b63a:('push','0x643c98'),0x54b684:('mov','dword ptr [esi + 0x44], 0x50'),0x54b795:('mov','edx, dword ptr [0x66a860]'),0x54b79b:('mov','bx, word ptr [edi + 0x4902]'),0x54b7fa:('mov','dword ptr [esp + 0x14], 2'),0x54b862:('mov','dword ptr [esp + 0x14], ecx'),0x54b8ae:('mov','dword ptr [esi + 0x70], ecx')}.items():self.assertEqual(c[a],w)
 def test_all_eight_exception_scopes_and_landing_bodies(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n)
  table=r(0x5e7ad0,64);self.assertEqual(hashlib.sha256(table).hexdigest(),'7630f7829322958006f160de2e6f00b5e9ff815115b14923ea12332eea257507')
  self.assertEqual([struct.unpack_from('<iI',table,i*8)for i in range(8)],[(-1,0x5a3034),(-1,0x5a303f),(-1,0x5a304a),(2,0x5a3067),(2,0x5a3072),(-1,0x5a3010),(-1,0x5a301b),(-1,0x5a3026)])
  self.assertEqual(hashlib.sha256(r(0x5a3010,137)).hexdigest(),'45cc5b0c94ea5024ed9f61a766ee2d7da098e680234f5f173e492b1029e1c82a')
