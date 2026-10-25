import hashlib,os,struct,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class WorldControllerDestructionEvidence(unittest.TestCase):
 def test_complete_bodies_and_controller_dispatch(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for a,n,d in [(0x4f2120,0x65,'498292fd41edf5a87e8f96ac8bec303f2acc79af0728bcc028392eff0eee49c0'),(0x4cd360,0xca,'109fd6d7897653fa9b0965018f3c147259b9cda88b7ca81a0203242e829598be'),(0x4d7ad0,0x32,'f3918109f186dc7972f1385b93a1129a246060cfeab3d4e91f57ad8c4925f461'),(0x478120,0x28,'4edfbfb3ad302cdffa8da0a5f09e1231ff3dafc906a70baf79ff3327b07c9aae')]:self.assertEqual(hashlib.sha256(p.get_data(a-0x400000,n)).hexdigest(),d)
  self.assertEqual(struct.unpack('<I',p.get_data(0x1bdcb4,4))[0],0x4f2120)
  self.assertEqual(p.get_data(0x23ac20,13),b'Screen Saver\0')
  self.assertEqual(p.get_data(0x1b7ae0,14),b"Oberon's Area\0")
 def test_order_and_live_registry_count(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  code={i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(p.get_data(0xf2120,0x65),0x4f2120)}
  self.assertEqual([v for v in code.values() if v[0]=='call'],[('call','0x4cd360'),('call','dword ptr [edx + 8]'),('call','0x50bdf0'),('call','0x4d7ad0'),('call','0x463fe0')])
  body={i.address:(i.mnemonic,i.op_str) for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(p.get_data(0xd7ad0,0x32),0x4d7ad0)}
  self.assertEqual(body[0x4d7af2],('mov','eax, dword ptr [0x66aa14]'))

 def test_base_area_destructor_and_complete_member_unwind_map(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for a,n,d in [(0x4ad5d0,0x1b1,'5690b2bd68a410285b09ddf40ea55811cf2858cabb03c45b1f02b54db0e49a44'),(0x5933d0,0x26,'2c896bfa56d3f519c2b4ffc72562002754e318046eaf56cddc73ea3fd2ce14f2'),(0x598e80,0x46,'e7385710182637687c06ce9caa21ad4525253a8f2d6b80e789d64f2c63ec14e6')]:self.assertEqual(hashlib.sha256(p.get_data(a-0x400000,n)).hexdigest(),d)
  self.assertEqual(struct.unpack('<10I',p.get_data(0x1dcd10,40)),(0xffffffff,0x598e80,0,0x598e8e,1,0x598e9c,2,0x598eaa,3,0x598eb8))
