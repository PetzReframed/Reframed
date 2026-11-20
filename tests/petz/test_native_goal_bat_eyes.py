import hashlib,os,struct,unittest
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class BattEyesGoalEvidence(unittest.TestCase):
 def test_complete_executor_descriptor_and_captures(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));body=p.get_data(0x137150,0x8b)
  self.assertEqual(hashlib.sha256(body).hexdigest(),'727eaf45a18b59727ac9accc3ef3b6b1e87b23012ecb332d445c8faebc4d0938')
  self.assertEqual(struct.unpack('<I',p.get_data(0x1be3fc,4))[0],0x537150)
  code={i.address:(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(body,0x537150)}
  expected={0x537170:('mov','eax, dword ptr [esi + 0x34]'),0x537173:('mov','byte ptr [esi + 0x139], 1'),0x537193:('mov','dword ptr [esi + 0x44], 4'),0x53719a:('mov','ecx, dword ptr [esi + 0x24]'),0x53719d:('mov','ecx, dword ptr [ecx + 0x3d50]'),0x5371a5:('call','dword ptr [edx + 0xc]'),0x5371a8:('cmp','dword ptr [eax + 4], 4'),0x5371ba:('sete','al'),0x5371cb:('mov','eax, dword ptr [esi + 0x30]'),0x5371ce:('mov','dword ptr [esi + 0x68], ecx'),0x5371d8:('ret','8')}
  for address,instruction in expected.items():self.assertEqual(code[address],instruction)
  self.assertFalse(any('0x138' in args for _,args in code.values()))
