"""Complete original MiniGame::GivePrize and capture/order evidence."""
import hashlib,os,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class MiniGamePrizeEvidence(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  data=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(data).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=data);cls.md=Cs(CS_ARCH_X86,CS_MODE_32)
 def asm(self,a,n):return[f'{i.mnemonic} {i.op_str}'for i in self.md.disasm(self.pe.get_data(a-0x400000,n),a)]
 def test_complete_149_byte_body(self):
  self.assertEqual(hashlib.sha256(self.pe.get_data(0x193b70,149)).hexdigest(),'ecf9357c712b21bc824112759145d48c4f4d6142d1fb6ddc9b85efde6f7251d6')
 def test_count_vector_filename_and_live_owner_capture_order(self):
  code=self.asm(0x593b70,149)
  ordered=['sub esp, 0x24','mov edi, dword ptr [esi + 0x4270]','call dword ptr [0x5a73a8]','sar eax, 2','idiv edi','mov eax, dword ptr [esi + 0x426c]','mov edi, dword ptr [eax + edx*4]','call dword ptr [edx + 0x2a4]','mov ecx, dword ptr [esi + 0x3c64]','call dword ptr [edx + 0x20]','mov ecx, dword ptr [esi + 0x4278]','call dword ptr [edi + 0x38]','call 0x594150']
  positions=[code.index(x)for x in ordered];self.assertEqual(positions,sorted(positions))
  self.assertEqual(code.count('mov ecx, dword ptr [esi + 0x4278]'),2)
  self.assertIn('push 0x2a',code);self.assertIn('mov eax, 0x1f4',code);self.assertIn('mov edx, 0x226',code)
  self.assertEqual([x for x in code if x.startswith('call ')],['call dword ptr [0x5a73a8]','call dword ptr [edx + 0x2a4]','call dword ptr [edx + 0x20]','call dword ptr [edi + 0x38]','call 0x594150'])
if __name__=='__main__':unittest.main()
