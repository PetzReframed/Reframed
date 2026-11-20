import os,unittest
from pathlib import Path
from hashlib import sha256
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class SceneGraphicsRemovalEvidence(unittest.TestCase):
 def test_full_body_reload_and_retained_owners(self):
  e=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));body=e.get_data(0x8d110,276)
  self.assertEqual(sha256(body).hexdigest(),'6e27c362e2da8dd3cce837ed0778cf879acab73a9ed6db4802e61f830c35b038')
  dis=Cs(CS_ARCH_X86,CS_MODE_32);ins={i.address:(i.mnemonic,i.op_str)for i in dis.disasm(body,0x48d110)}
  for address,expected in [(0x48d119,('mov','ecx, dword ptr [0x668e30]')),(0x48d138,('call','0x47b240')),(0x48d13d,('mov','eax, dword ptr [0x668e30]')),(0x48d148,('mov','dword ptr [esp + 0x10], eax')),(0x48d14c,('mov','al, byte ptr [edi + 0x136]')),(0x48d1fe,('call','0x519180'))]:self.assertEqual(ins[address],expected)
  self.assertEqual(e.get_data(0x119180,3),bytes.fromhex('c20800'))
  helper={i.address:(i.mnemonic,i.op_str)for i in dis.disasm(e.get_data(0x8d460,35),0x48d460)}
  self.assertEqual(helper[0x48d467],('mov','ecx, dword ptr [ecx + 0x30]'))
  self.assertEqual(helper[0x48d46c],('push','ecx'))
  self.assertEqual(helper[0x48d46f],('call','dword ptr [edx + 0x10]'))
  self.assertEqual(helper[0x48d472],('ret','4'))
