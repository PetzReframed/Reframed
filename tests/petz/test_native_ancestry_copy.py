import hashlib,os,struct,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class AncestryCopyEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):evidence.NativeBreedStartupValuesTests.setUpClass();cls.audit=evidence.NativeBreedStartupValuesTests();cls.pe=cls.audit.exe
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_copy_clone_and_unwind(self):
  for a,n,h in [(0x4eee00,281,'f88c506e12ea306d2092238e41fb5ff8acc88a17d0c664cfa0dda91827876490'),(0x4eefa0,261,'1828044d4df1158863d262f83923aedf211866eed51847de58ffd373be058a32'),(0x59c490,11,'b27526358de8278fe155e3ad61ba8f134d434c79d7f08a45b0c76a24d9b701a9')]:
   raw=self.read(a,n);self.assertEqual(hashlib.sha256(raw).hexdigest(),h);ins=list(self.audit.dis.disasm(raw,a));self.assertEqual(ins[-1].address+ins[-1].size,a+n);self.assertEqual(ins[-1].mnemonic,'ret')
  # The one unwind state owns only operator-new's receiver, not strings.
  self.assertEqual(struct.unpack('<8I',self.read(0x5e0548,32)),(0x19930520,1,0x5e0568,0,0,0,0,0))
  self.assertEqual(struct.unpack('<2I',self.read(0x5e0568,8)),(0xffffffff,0x59c490))
 def test_reload_and_unsigned_depth_instructions(self):
  c={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x4eee00,281),0x4eee00)}
  for a,w in {0x4eee63:('call','0x463ff0'),0x4eee6d:('mov','dword ptr [ebx + 8], edx'),0x4eee70:('mov','edi, dword ptr [ebp + 8]'),0x4eeeb0:('mov','edi, dword ptr [ebp + 0xc]'),0x4eeef0:('mov','edi, dword ptr [ebp + 0x10]')}.items():self.assertEqual(c[a],w)
  c={i.address:(i.mnemonic,i.op_str)for i in self.audit.dis.disasm(self.read(0x4eefa0,261),0x4eefa0)}
  for a,w in {0x4eefe9:('mov','dword ptr [esp + 0x1c], 0xffffffff'),0x4eeff8:('call','0x4eefa0'),0x4ef046:('call','0x4eefa0'),0x4ef02c:('jbe','0x4ef035'),0x4ef07c:('ja','0x4ef080')}.items():self.assertEqual(c[a],w)
