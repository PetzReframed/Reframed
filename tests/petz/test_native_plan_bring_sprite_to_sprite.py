import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class BringSpriteToSpriteEvidence(unittest.TestCase):
 def test_complete_body_descriptor_and_every_phase(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(struct.unpack('<I',r(0x5bebcc,4))[0],0x553f50)
  raw=r(0x553f50,540);self.assertEqual(hashlib.sha256(raw).hexdigest(),'ffdbabc686f9f05e4a4fd4cbfa6b0f8b962e832e01030f1bbb2eee0f1859726f')
  self.assertEqual(struct.unpack('<7I',r(0x55416c,28)),(0x553fc8,0x554053,0x55408b,0x5540cc,0x5540e3,0x55411d,0x553fe6))
  self.assertEqual(list(r(0x554188,17)),[0,6,6,6,1,6,6,6,2,6,6,6,3,6,4,6,5])
  d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32);c={i.address:(i.mnemonic,i.op_str)for i in d.disasm(raw,0x553f50)}
  for a,w in {0x553f86:('mov','edx, dword ptr [esi]'),0x553f88:('mov','ebx, dword ptr [esi + 0x3310]'),0x553fe6:('cmp','ebp, dword ptr [edi + 4]'),0x554006:('cmp','eax, 8'),0x554021:('mov','eax, dword ptr [edi + 0x38]'),0x554070:('sar','eax, 1'),0x5540c1:('call','dword ptr [edx + 0x678]'),0x5540f4:('cmp','edx, 0x4b'),0x554128:('mov','edi, dword ptr [eax + 0x14]'),0x55412b:('mov','ebx, dword ptr [esi]'),0x554134:('call','0x4eace0'),0x554143:('mov','ecx, dword ptr [esi + 0x3d50]')}.items():self.assertEqual(c[a],w)
