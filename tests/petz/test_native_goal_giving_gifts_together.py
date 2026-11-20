import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class GivingGiftsTogetherEvidence(unittest.TestCase):
 def test_complete_body_descriptor_rtti_and_capture_order(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n);u=lambda a:struct.unpack('<I',r(a,4))[0]
  self.assertEqual(u(0x5be1f4),0x53e590);self.assertEqual(r(u(u(0x5be1ec)+12)+8,50).split(b'\0')[0],b'.?AVGoalGivingGiftsTogether@@')
  self.assertEqual(hashlib.sha256(r(0x53e590,186)).hexdigest(),'35907bf016d44e44cced4c16ab05cd81d00ede2a51ae9a951f0a478c7b1fadb5')
  d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32);c={i.address:(i.mnemonic,i.op_str) for i in d.disasm(r(0x53e590,186),0x53e590)}
  for a,w in {0x53e5e8:('mov','dword ptr [eax + 0x34], 0'),0x53e5ef:('mov','dword ptr [esi + 0x3c], 1'),0x53e5f6:('mov','ecx, dword ptr [edi + 0x3d50]'),0x53e611:('mov','ecx, dword ptr [esi + 0x28]'),0x53e614:('mov','dword ptr [esi + 0x44], 0x1f'),0x53e62e:('call','dword ptr [edx + 0x3a0]'),0x53e634:('mov','eax, dword ptr [edi]'),0x53e636:('push','0x1f'),0x53e638:('push','0x1c'),0x53e63a:('push','0x14'),0x53e63f:('call','dword ptr [eax + 0x808]'),0x53e647:('ret','8')}.items():self.assertEqual(c[a],w)
