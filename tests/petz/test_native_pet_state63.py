import hashlib,os,struct,unittest
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class State63Evidence(unittest.TestCase):
 def setUp(self):self.p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
 def data(self,a,b):return self.p.get_data(a-0x400000,b-a)
 def test_complete_executor_descriptor_and_categories(self):
  data=self.data(0x579a00,0x579ceb)
  self.assertEqual(hashlib.sha256(data).hexdigest(),'f94264e5a69f093d8e7ff228ef85d64d3634e71fbdd3555418b8882071bdc50c')
  self.assertEqual(struct.unpack('<I',self.data(0x5bf708,0x5bf70c))[0],0x579a00)
  self.assertEqual(hashlib.sha256(self.data(0x579cec,0x579d0c)).hexdigest(),'4fc8f834d770fa8680f649761ad17e2d24fbdf7168229d465f844bd84e85c3be')
  self.assertEqual(struct.unpack('<8I',self.data(0x579cec,0x579d0c)),(0x579ca1,0x579c09,0x579c09,0x579c09,0x579c09,0x579c09,0x579bf8,0x579bf8))
 def test_reused_argument_strict_thresholds_and_captures(self):
  c={i.address:(i.mnemonic,i.op_str) for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(self.data(0x579a00,0x579ceb),0x579a00)}
  self.assertFalse(any(op=='sub' and arg.startswith('esp,') for op,arg in c.values()))
  expected={0x579a29:('mov','edx, dword ptr [esi]'),0x579a2d:('mov','dword ptr [esi + 0x4b68], 0'),0x579a40:('setl','al'),0x579a57:('lea','eax, [esp + 0x14]'),0x579a93:('call','dword ptr [eax + 8]'),0x579aab:('mov','ebp, dword ptr [0x5a73a8]'),0x579ab4:('jge','0x579b10'),0x579acd:('cmp','edx, 0x14'),0x579ade:('call','dword ptr [edx + 0x84]'),0x579b04:('call','0x4d32f0'),0x579b10:('test','byte ptr [esp + 0x14], 1'),0x579b2e:('mov','edi, dword ptr [esi + 0x4b68]'),0x579b3c:('call','dword ptr [eax + 0xc]'),0x579b63:('jg','0x579b95'),0x579b9f:('call','dword ptr [edx + 0x5c]'),0x579bbf:('cmp','edx, 0x19'),0x579bc8:('call','dword ptr [edx + 0x3a8]'),0x579bd3:('call','dword ptr [eax + 0x18c]'),0x579bdb:('mov','eax, dword ptr [esi + 0x4948]'),0x579c4a:('cmp','dword ptr [esi + 0x494c], ebx'),0x579c88:('mov','ecx, dword ptr [esi + 0x4940]'),0x579cc9:('add','eax, 0x368'),0x579ce8:('ret','0xc')}
  for a,v in expected.items():self.assertEqual(c[a],v)
