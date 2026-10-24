import os,unittest
from pathlib import Path
from hashlib import sha256
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original executable')
class CarryBabyEvidence(unittest.TestCase):
 def test_full_body_and_run_update_entry(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));code=p.get_data(0x180f50,240);self.assertEqual(sha256(code).hexdigest(),'89b6a010e61caa11e7ee6292cf240215e77235b7f9f59c0321a19cc1e2be0cd4');d={i.address:(i.mnemonic,i.op_str)for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(code,0x580f50)}
  for a,x in [(0x580f50,('mov','edx, dword ptr [0x66a860]')),(0x580f62,('mov','bx, word ptr [esi + 0x4900]')),(0x580f6c,('mov','edi, dword ptr [0x66a85c]')),(0x580f76,('cmp','word ptr [ebp + 0x3694], bx')),(0x580f8d,('cmp','bx, -1')),(0x580fa7,('call','dword ptr [ebx + 0xe8]')),(0x580fb5,('call','dword ptr [ebx + 0xf8]')),(0x580fc9,('call','dword ptr [ebp + 0x38]')),(0x580fda,('call','dword ptr [edx + 0x38c]')),(0x581013,('call','dword ptr [edx + 0x394]')),(0x58101e,('call','dword ptr [edx + 0x738]'))]:self.assertEqual(d[a],x)
  caller=list(Cs(CS_ARCH_X86,CS_MODE_32).disasm(p.get_data(0xd3053,5),0x4d3053));self.assertEqual((caller[0].mnemonic,caller[0].op_str),('call','0x580f50'))
