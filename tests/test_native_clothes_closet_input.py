"""Original closet rejects visible outer cells before its per-cell hit test."""
import hashlib,os,unittest
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class ClosetInputSource(unittest.TestCase):
 def test_inventory_rect_rejects_before_cell_loop(self):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')
  pe=pefile.PE(data=raw)
  try:
   ins=[(i.mnemonic,i.op_str)for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(pe.get_data(0xe5c61,48),0x4e5c61)]
   self.assertEqual(ins,[('cmp','ebx, dword ptr [ebp + 0x8a0]'),('jl','0x4e5e2c'),('cmp','ebx, dword ptr [ebp + 0x8a8]'),('jge','0x4e5e2c'),('cmp','esi, dword ptr [ebp + 0x8a4]'),('jl','0x4e5e2c'),('cmp','esi, dword ptr [ebp + 0x8ac]'),('jge','0x4e5e2c')])
  finally:pe.close()
