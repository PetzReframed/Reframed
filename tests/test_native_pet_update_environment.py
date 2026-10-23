import os,unittest,hashlib,struct
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativePetUpdateEnvironmentTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes();assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab';cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_native_bodies(self):
  for a,n,h in [(0x51d8d0,245,'9e23c897893810428987d372c5be7df0f749a39836d3bf34b059c45256ad2a99'),(0x4ffea0,2643,'c379aa8607826f04f5b70ff06b86bc8b7be5eb599bf0729b7c9dea773e4f844b'),(0x51d5e0,391,'d884e6805cb4f5a4eb1950597288f31318cc5152178defc858a4060574792166'),(0x51d770,348,'db52de030c3926e1d77dd4c272ef5ae5aac9ca6bb670649c285aeb69a95f64ff')]:self.assertEqual(hashlib.sha256(self.read(a,n)).hexdigest(),h)
 def test_root_slots_and_empty_event_live_tail(self):
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:
   for slot,target in [(0x94,0x480550),(0x2b8,0x420b90),(0x794,0x4ffea0),(0x4f4,0x51d8d0),(0x50c,0x51d5e0),(0x4f0,0x51d770)]:self.assertEqual(struct.unpack('<I',self.read(table+slot,4))[0],target)
  ins={i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(self.read(0x500889,106),0x500889)}
  self.assertEqual(ins[0x500899],('call','dword ptr [edx + 0x28]'))
  self.assertEqual(ins[0x50089c],('mov','eax, dword ptr [esi + 0x4b4c]'))
  self.assertEqual(ins[0x5008b9],('call','dword ptr [edx]'))
  self.assertEqual(ins[0x5008da],('mov','byte ptr [esi + 0x4b54], 0'))
 def test_name_pointer_getter_uses_address_identity_not_empty_string_contents(self):
  self.assertEqual(self.read(0x4b9f70,13),bytes.fromhex('8b410485c07505b828645b00c3'))
if __name__=='__main__':unittest.main()
