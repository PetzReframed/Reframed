import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class IdleWithPetEvidence(unittest.TestCase):
 def test_full_body_table_descriptor_and_range_rng(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n);u=lambda a:struct.unpack('<I',r(a,4))[0]
  self.assertEqual(u(0x5be550),0x540f20);self.assertEqual(r(u(u(0x5be548)+12)+8,40).split(b'\0')[0],b'.?AVGoalIdleWithPet@@')
  self.assertEqual(hashlib.sha256(r(0x540f20,156)).hexdigest(),'6baaf9fa00fe6a3702dfc181030cb34ee07ff1ef153e4a15406575bf5d70093b')
  self.assertEqual(struct.unpack('<5I',r(0x540fbc,20)),(0x540f6c,0x540f78,0x540f84,0x540f90,0x540f9c))
  self.assertEqual(hashlib.sha256(r(0x490bc0,64)).hexdigest(),'7107617ab51b4c11c84bd1e5ce64593582c9292041fd2aa896bd55d04bc5f749')
  d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32);c={i.address:(i.mnemonic,i.op_str) for i in d.disasm(r(0x540f20,156),0x540f20)}
  for a,w in {0x540f40:('push','5'),0x540f42:('push','1'),0x540f57:('call','0x490bc0'),0x540fa6:('mov','edx, dword ptr [ebx]'),0x540fa8:('push','0x14'),0x540faf:('call','dword ptr [edx + 0x804]'),0x540fb9:('ret','8')}.items():self.assertEqual(c[a],w)
