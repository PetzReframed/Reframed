import hashlib, os, struct, unittest
from pathlib import Path
import capstone, pefile

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'original executable required')
class BatEyesPlanEvidence(unittest.TestCase):
 def setUp(self):
  self.pe = pefile.PE(str(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe'))
 def data(self, start, end):
  return self.pe.get_data(start - 0x400000, end - start)
 def code(self, start, end):
  return {i.address:(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(self.data(start,end),start)}
 def test_complete_body_stack_layout_dispatch_and_order(self):
  self.assertEqual(struct.unpack('<I',self.data(0x5bebec,0x5bebf0))[0],0x553320)
  body=self.data(0x553320,0x55374f)
  self.assertEqual(hashlib.sha256(body).hexdigest(),'80063ba6e264286f481674860f18b00308a3447363b4f276bb70366a465e7302')
  code=self.code(0x553320,0x55374f)
  expected={0x553335:('sub','esp, 0x14c'),0x55336a:('mov','eax, dword ptr [esi + 0x34]'),0x55337c:('mov','eax, dword ptr [esi + 0x28]'),0x55337f:('mov','dword ptr [esi + 0x34], ebx'),0x5533af:('sub','esp, 0x10'),0x5533ce:('sub','esp, 0x10'),0x5533f4:('call','0x51a460'),0x55340a:('call','dword ptr [edx + 0x10]'),0x55340d:('mov','dword ptr [esp + 0x1c], 0x5b8830'),0x55343f:('call','0x500900'),0x553459:('call','0x51aaf0'),0x553471:('call','0x51aaf0'),0x5534be:('mov','eax, dword ptr [edi + 0x3e04]'),0x5534c4:('mov','edx, dword ptr [edi]'),0x5534ec:('mov','eax, dword ptr [esi + 0x24]'),0x553546:('push','0x1d7'),0x55355a:('cmp','eax, ecx'),0x553565:('and','ecx, 0x80000003'),0x5535f7:('mov','esi, dword ptr [eax + 0x14]'),0x5535fa:('mov','ebp, dword ptr [edi]'),0x553602:('call','0x4eace0'),0x553611:('mov','edi, dword ptr [edi + 0x3d50]'),0x55366f:('jle','0x553553'),0x5536bd:('cmp','dword ptr [eax + 0x78], 8'),0x5536d7:('jle','0x553553'),0x553702:('and','eax, 0x80000003'),0x55374c:('ret','8')}
  for address,instruction in expected.items():self.assertEqual(code[address],instruction)
  jumps=struct.unpack('<12I',self.data(0x553750,0x553780)); indices=self.data(0x553780,0x55379b)
  self.assertEqual({n:jumps[i] for n,i in enumerate(indices) if i!=11},{0:0x5534b4,4:0x5534fa,6:0x553506,8:0x55352b,12:0x5535be,16:0x5535d1,20:0x553623,21:0x553640,24:0x553688,25:0x5536a5,26:0x5536ed})
  self.assertEqual(hashlib.sha256(self.data(0x553750,0x55379b)).hexdigest(),'e8bc8c46093b2e66cee8b9bad6ef0bd35cdeb094800a106779d15eb83756a938')
 def test_exception_scopes_reference_constructor_and_eye_action(self):
  self.assertEqual(struct.unpack('<8i',self.data(0x5e8180,0x5e81a0)),(-1,0x5a37c0,-1,0x5a37cb,-1,0x5a37d6,2,0x5a37e1))
  code=self.code(0x5a37c0,0x5a37f6)
  for a,dest in [(0x5a37c6,'0x4acbf0'),(0x5a37d1,'0x4d2690'),(0x5a37dc,'0x51aaf0'),(0x5a37e7,'0x51aaf0')]:self.assertEqual(code[a],('jmp',dest))
  code=self.code(0x4d3f80,0x4d3fea)
  self.assertEqual(code[0x4d3fbd],('mov','ecx, dword ptr [eax + 0x130]'))
  self.assertEqual(code[0x4d3fd0],('call','dword ptr [0x5b57f0]'))
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',self.data(table+0x690,table+0x694))[0],0x4f4290)
  code=self.code(0x4f4290,0x4f42aa)
  self.assertEqual(code[0x4f4299],('call','dword ptr [eax + 0x84]'))
  self.assertEqual(code[0x4f429f],('push','0xb'))
  self.assertEqual(code[0x4f42a3],('call','0x4d32f0'))
