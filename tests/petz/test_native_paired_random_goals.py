import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class PairedRandomGoalEvidence(unittest.TestCase):
 def setUp(self):
  self.p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));self.r=lambda a,n:self.p.get_data(a-0x400000,n);self.u=lambda a:struct.unpack('<I',self.r(a,4))[0];self.d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32)
 def test_enemy_whole_body_descriptor_rtti(self):
  self.assertEqual(self.u(0x5be2bc),0x53b6b0);self.assertEqual(self.r(self.u(self.u(0x5be2b4)+12)+8,50).split(b'\0')[0],b'.?AVGoalDealWithEnemy@@')
  raw=self.r(0x53b6b0,128);self.assertEqual(hashlib.sha256(raw).hexdigest(),'74f1f3b159513e8abb855ac943406b4df3c99a869a16278dc8c2e5281a41531e')
  c={i.address:(i.mnemonic,i.op_str) for i in self.d.disasm(raw,0x53b6b0)}
  for a,w in {0x53b6d0:('push','3'),0x53b6e7:('call','0x490bc0'),0x53b71a:('mov','edx, dword ptr [ebx]'),0x53b71c:('push','0x32'),0x53b723:('call','dword ptr [edx + 0x804]')}.items():self.assertEqual(c[a],w)
 def test_adult_child_whole_body_table_and_choice_helper(self):
  self.assertEqual(self.u(0x5be424),0x536750);self.assertEqual(self.r(self.u(self.u(0x5be41c)+12)+8,50).split(b'\0')[0],b'.?AVGoalAdultAndChildTogether@@')
  raw=self.r(0x536750,275);self.assertEqual(hashlib.sha256(raw).hexdigest(),'96b83af544b7eafc3db401fd16574527727641b7016bff33e148fcbdaf0dc5d0')
  self.assertEqual(struct.unpack('<5I',self.r(0x536864,20)),(0x5367e4,0x5367f0,0x5367fc,0x536808,0x536814))
  self.assertEqual(hashlib.sha256(self.r(0x490a30,43)).hexdigest(),'777084bdcff0c4f7fcca95c3120847885d8756f434f9ebf1db5b00e06074c7d9')
  c={i.address:(i.mnemonic,i.op_str) for i in self.d.disasm(raw,0x536750)}
  for a,w in {0x53677d:('mov','esi, dword ptr [eax + 0x24]'),0x536784:('call','0x490bc0'),0x5367ab:('je','0x5367bd'),0x5367c3:('call','0x490a30'),0x53681e:('mov','eax, dword ptr [esp + 0x14]'),0x536828:('call','dword ptr [edx + 0x920]'),0x53682e:('mov','edx, dword ptr [ebp]'),0x536831:('push','0x4b')}.items():self.assertEqual(c[a],w)
