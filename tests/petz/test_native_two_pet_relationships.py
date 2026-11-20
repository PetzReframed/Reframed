import hashlib,os,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class PeerRelationshipLayoutEvidence(unittest.TestCase):
 def test_original_identity_category_and_shared_value_layout(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));raw=p.get_data(0x1310f0,0x31b)
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'4e6026d1d307c2acfd56af549a515109a2f819accc4886af56ad32f75e9fa9a4')
  dis=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32);code={i.address:(i.mnemonic,i.op_str) for i in dis.disasm(raw,0x5310f0)}
  expected={0x53114b:('lea','esi, [ecx + 0x39b4]'),0x53119a:('mov','ecx, dword ptr [edi + 0xc]'),0x5311a2:('lea','ecx, [ecx + ebx + 0x10]'),0x5311b0:('add','ebx, 0x24'),0x531225:('mov','eax, dword ptr [edi + 0x18]'),0x53122b:('cmp','word ptr [eax], bx'),0x531231:('add','eax, 0x14'),0x5312c1:('cmp','dword ptr [eax], ebp'),0x531316:('mov','eax, dword ptr [edi + 0x24]'),0x531353:('mov','ecx, dword ptr [edi + 0x30]')}
  for address,instruction in expected.items():self.assertEqual(code[address],instruction)
  equality={i.address:(i.mnemonic,i.op_str) for i in dis.disasm(p.get_data(0x133130,0x34),0x533130)}
  self.assertEqual(equality[0x53313f],('call','dword ptr [0x5a743c]'));self.assertEqual(equality[0x53314d],('cmp','cx, word ptr [edi + 0x10]'))

  identifier={i.address:(i.mnemonic,i.op_str) for i in dis.disasm(p.get_data(0x92cf0,8),0x492cf0)}
  self.assertEqual(identifier[0x492cf0],('jmp','0x4a6fe0'))
  target=list(dis.disasm(p.get_data(0xa6fe0,8),0x4a6fe0));self.assertEqual((target[0].mnemonic,target[0].op_str),('mov','ax, word ptr [ecx + 0x3692]'))
