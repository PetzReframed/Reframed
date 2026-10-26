import hashlib,os,struct,unittest
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class State8Evidence(unittest.TestCase):
 def test_complete_body_descriptor_argument_alias_and_rng_captures(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));data=p.get_data(0x127af0,0x156)
  self.assertEqual(hashlib.sha256(data).hexdigest(),'95fac9da05179ee5480f33009b5debe58b1cf7921a701920ffbde82a0be4a6f7')
  self.assertEqual(struct.unpack('<I',p.get_data(0x1bf134,4))[0],0x527af0)
  c={i.address:(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(data,0x527af0)}
  expected={0x527af4:('sub','esp, 8'),0x527b20:('call','dword ptr [edx + 0x8b8]'),0x527b2c:('call','dword ptr [eax + 0x56c]'),0x527b32:('mov','dword ptr [esi + 0x4b8c], 0'),0x527b6b:('call','dword ptr [edx + 0xbc]'),0x527b75:('jge','0x527b96'),0x527b89:('call','0x4d32f0'),0x527b98:('lea','ecx, [esp + 0x14]'),0x527bb8:('mov','eax, dword ptr [esi + 0x4b8c]'),0x527bbe:('mov','edi, dword ptr [0x5a73a8]'),0x527bca:('mov','dword ptr [esi + 0x4b8c], edx'),0x527bd0:('jle','0x527bf9'),0x527bdf:('cmp','edx, 0x19'),0x527bee:('call','dword ptr [edx + 0x5c]'),0x527c05:('call','edi'),0x527c12:('cmp','edx, 0x32'),0x527c38:('call','dword ptr [edx + 0x4a0]'),0x527c43:('ret','0xc')}
  for a,v in expected.items():self.assertEqual(c[a],v)
 def test_locomotion_state7_branch(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));data=p.get_data(0x126e8a,0x1b)
  self.assertEqual(hashlib.sha256(data).hexdigest(),'c3a14720217cc99a5734bfa5dc00c2300865b8690ca15161ca9c5ee85596c6c7')
  c={i.address:(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(data,0x526e8a)}
  self.assertEqual(c[0x526e97],('push','7'));self.assertEqual(c[0x526e9b],('call','0x4d32f0'));self.assertEqual(c[0x526ea0],('jmp','0x5270af'))
