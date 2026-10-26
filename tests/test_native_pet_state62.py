import hashlib,os,struct,unittest
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class State62Evidence(unittest.TestCase):
 def setUp(self):self.p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
 def data(self,a,b):return self.p.get_data(a-0x400000,b-a)
 def code(self,a,b):return {i.address:(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(self.data(a,b),a)}
 def test_complete_body_tables_and_captured_order(self):
  self.assertEqual(struct.unpack('<I',self.data(0x5bf6f8,0x5bf6fc))[0],0x578bb0)
  self.assertEqual(hashlib.sha256(self.data(0x578bb0,0x579923)).hexdigest(),'cb1ed1de79543ae6f052d977cff0d420cf41ca56dcd815fb39ec41c8f6946f4c')
  self.assertEqual(hashlib.sha256(self.data(0x579924,0x579954)).hexdigest(),'aa64dc0e3af6fce284162d3e9ccfd367449765047920b5cb95ee1dc5799f7a01')
  self.assertEqual(struct.unpack('<8I',self.data(0x579924,0x579944)),(0x579726,0x579704,0x5796e2,0x5796ca,0x5796d6,0x5796b1,0x57965f,0x578edf))
  self.assertEqual(self.data(0x57994c,0x579954),bytes([0,0,1,1,1,1,1,1]))
  c=self.code(0x578bb0,0x579923)
  expected={0x578bc5:('sub','esp, 0x120'),0x578beb:('mov','ebp, dword ptr [0x5a73a8]'),0x578c38:('call','0x4ba5a0'),0x578c3d:('cmp','dword ptr [esi + 0x4b1c], eax'),0x578ccf:('call','0x47e620'),0x578d0f:('call','dword ptr [edi + 0x3d4]'),0x578e0d:('cmp','eax, 0x32'),0x578e87:('call','dword ptr [edi + 0x618]'),0x578f47:('call','dword ptr [edx + 0x8c0]'),0x57910c:('cmp','dword ptr [esi + 0x4940], ebp'),0x579114:('call','dword ptr [0x5a73a8]'),0x57916d:('call','0x4ba5a0'),0x579172:('cmp','dword ptr [esi + 0x4b1c], eax'),0x5791cb:('mov','ecx, dword ptr [0x663238]'),0x5791d1:('call','0x45f250'),0x579388:('call','dword ptr [edx + 0x274]'),0x579422:('call','0x4cdec0'),0x579574:('call','dword ptr [eax + 0x298]'),0x5795f3:('call','dword ptr [ebp + 0x2a4]'),0x5797bb:('call','dword ptr [edx + 0x8c0]'),0x5797c8:('call','dword ptr [eax + 0x8c4]'),0x5798e6:('call','dword ptr [eax + 8]'),0x579920:('ret','0xc')}
  for a,i in expected.items():self.assertEqual(c[a],i)
 def test_five_reference_unwind_scopes_and_chance_math(self):
  self.assertEqual(struct.unpack('<10i',self.data(0x5e94d0,0x5e94f8)),(-1,0x5a48a0,-1,0x5a48c1,-1,0x5a48cc,-1,0x5a48ab,-1,0x5a48b6))
  self.assertEqual(hashlib.sha256(self.data(0x5a48a0,0x5a48e1)).hexdigest(),'77eaffb01abfe8ec83bc3bfd09c7fe945f0869a1fba410f4212a27f3d1596446')
  c=self.code(0x5a48a0,0x5a48e1)
  for a in [0x5a48a6,0x5a48b1,0x5a48bc,0x5a48c7,0x5a48d2]:self.assertEqual(c[a],('jmp','0x4acbf0'))
  self.assertEqual(hashlib.sha256(self.data(0x490b60,0x490b87)).hexdigest(),'d5f73ceb64623f5a9636dcb0b3a8650c723504e2482f174961bf9ae5cb4766dc')
  self.assertEqual(self.data(0x45b580,0x45b584),bytes.fromhex('8b4104c3'))
  for table in [0x5ab4b4,0x5b87d4,0x5b7dc0,0x5b8858,0x5b9270]:self.assertEqual(struct.unpack('<I',self.data(table+8,table+12))[0],0x45b580)

 def test_velocity_output_is_two_double_words(self):
  c=self.code(0x4a89e0,0x4a8a7e)
  for a,operand in [(0x4a8a5d,'dword ptr [ecx], edx'),(0x4a8a67,'dword ptr [ecx + 4], edx'),(0x4a8a6e,'dword ptr [ecx + 8], edx'),(0x4a8a75,'dword ptr [ecx + 0xc], edx')]:self.assertEqual(c[a],('mov',operand))
  body=self.code(0x578bb0,0x579923)
  for a,operand in [(0x5792ae,'eax, [esp + 0xf0]'),(0x579372,'eax, [esp + 0xcc]'),(0x579463,'edx, [esp + 0x100]'),(0x579561,'edx, [esp + 0xe0]')]:self.assertEqual(body[a],('lea',operand))
