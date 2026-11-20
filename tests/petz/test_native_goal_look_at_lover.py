import hashlib,os,struct,unittest
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class LookAtLoverGoalEvidence(unittest.TestCase):
 def test_complete_body_descriptor_and_live_status(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n);raw=r(0x542450,134)
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'57ad2e0ac5ec74c0348c25acf2efc2b1b26769437c7a9a582a166ae08a17e52b');self.assertEqual(struct.unpack('<I',r(0x5be5f0,4))[0],0x542450)
  ins=list(capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(raw,0x542450));self.assertEqual(ins[-1].address+ins[-1].size,0x5424d6);self.assertEqual(ins[-1].mnemonic,'ret');c={i.address:(i.mnemonic,i.op_str)for i in ins}
  for a,w in {0x542470:('mov','byte ptr [esi + 0x139], 1'),0x542482:('call','dword ptr [edx + 0xc]'),0x542485:('cmp','dword ptr [eax + 4], 0x34'),0x54248b:('mov','eax, dword ptr [eax + 0x28]'),0x542497:('sete','al'),0x5424a2:('mov','eax, dword ptr [esi + 0x34]'),0x5424a5:('mov','ecx, dword ptr [esi + 0x28]'),0x5424aa:('mov','dword ptr [esi + 0x68], ecx'),0x5424cb:('mov','dword ptr [esi + 0x44], 0x30')}.items():self.assertEqual(c[a],w)
