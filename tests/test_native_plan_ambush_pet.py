import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class AmbushPlanEvidence(unittest.TestCase):
 def test_complete_body_phase_map_wrapper_and_capture_pins(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(struct.unpack('<I',r(0x5bebfc,4))[0],0x552e90)
  raw=r(0x552e90,997);self.assertEqual(hashlib.sha256(raw).hexdigest(),'d0bb238976231b145a2451c5b15390394abcd16848956fdc3c3c668acbaa6fda')
  table=struct.unpack('<12I',r(0x553278,48));self.assertEqual(table,(0x552f33,0x552fa2,0x552fe7,0x553070,0x553260,0x553102,0x5530bc,0x5531b0,0x5531cc,0x553221,0x5531e4,0x55311c))
  phases={0:0,4:1,8:2,10:3,11:4,12:5,14:6,28:7,30:8,32:9,40:10,44:9};self.assertEqual(list(r(0x5532a8,45)),[phases.get(i,11)for i in range(45)])
  self.assertEqual(hashlib.sha256(r(0x4f3c30,119)).hexdigest(),'3be7686b8b61062fd2d49d63bf0fe5f6cbe0a5ce03fa0b451914e25445041400')
  for table in[0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',r(table+0x650,4))[0],0x4f3c30)
  d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32);c={i.address:(i.mnemonic,i.op_str)for i in d.disasm(raw,0x552e90)}
  for a,w in {0x552e90:('sub','esp, 0x10'),0x552ec1:('mov','dword ptr [esp + 0x24], ecx'),0x552ee2:('mov','ebp, dword ptr [esp + 0x18]'),0x552eee:('mov','byte ptr [edi + 0x6c], dl'),0x552f64:('mov','edx, dword ptr [esi]'),0x552f66:('mov','byte ptr [esi + 0x3d70], al'),0x552fe7:('mov','eax, dword ptr [esi]'),0x552fe9:('mov','ebp, dword ptr [esi + 0x302c]'),0x55303e:('mov','edx, dword ptr [esi]'),0x553042:('mov','dword ptr [esi + 0x3c7c], eax'),0x553081:('cmp','edx, 0x50'),0x5530d8:('mov','ebp, dword ptr [ebx]'),0x5530da:('call','0x4eace0'),0x5530e4:('call','dword ptr [ebp + 0x790]'),0x55316f:('cmp','byte ptr [eax + 0x3e0c], bl')}.items():self.assertEqual(c[a],w)
