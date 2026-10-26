import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class CatFightResponseEvidence(unittest.TestCase):
 def test_complete_body_and_reference_output_abi(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(struct.unpack('<I',r(0x5bde60,4))[0],0x4f9c30)
  raw=r(0x4f9c30,1665);self.assertEqual(hashlib.sha256(raw).hexdigest(),'413058196c28fe97f126498b4bdf369ba90a4d17dbf8796a1329af519214e79f')
  d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32);c={i.address:(i.mnemonic,i.op_str)for i in d.disasm(raw,0x4f9c30)}
  for a,w in {0x4f9c45:('sub','esp, 0x94'),0x4f9c96:('mov','al, byte ptr [esi + 0x4b6c]'),0x4f9c9c:('mov','edi, dword ptr [esi + 0x4b1c]'),0x4f9d03:('mov','byte ptr [esi + 0x4b6c], 1'),0x4f9dba:('cmp','eax, 0x52'),0x4f9f06:('cmp','eax, ebp'),0x4f9f08:('mov','dword ptr [esp + 0x44], eax'),0x4fa04d:('mov','byte ptr [esp + 0xb8], 1'),0x4fa055:('call','dword ptr [eax + 0x298]'),0x4fa0c2:('call','dword ptr [ebx + 0x2a4]'),0x4fa139:('push','0'),0x4fa13b:('push','1'),0x4fa141:('push','0'),0x4fa143:('push','-1'),0x4fa145:('push','0'),0x4fa147:('push','3'),0x4fa155:('call','dword ptr [ebp + 0x394]'),0x4fa198:('mov','dword ptr [esp + 0xac], 0xffffffff'),0x4fa1f3:('cmp','edx, 0x19')}.items():self.assertEqual(c[a],w)
 def test_eh_scopes_and_zero_size_allocation(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n);d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32)
  c={i.address:(i.mnemonic,i.op_str)for i in d.disasm(r(0x59cc00,37),0x59cc00)}
  self.assertEqual(c[0x59cc00],('lea','ecx, [ebp - 0x9c]'));self.assertEqual(c[0x59cc06],('jmp','0x4e99e0'));self.assertEqual(c[0x59cc0b],('lea','ecx, [ebp - 0x68]'));self.assertEqual(c[0x59cc13],('lea','ecx, [ebp - 0x7c]'))
  c={i.address:(i.mnemonic,i.op_str)for i in d.disasm(r(0x463ff0,42),0x463ff0)}
  self.assertEqual(c[0x463ff6],('cmp','esi, 1'));self.assertEqual(c[0x463ffd],('mov','dword ptr [esp + 0xc], 1'));self.assertEqual(c[0x464009],('jb','0x46400f'))
