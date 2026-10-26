import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class CapturedSpritePlanEvidence(unittest.TestCase):
 def test_full_body_descriptor_and_capture_order(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(struct.unpack('<I',r(0x5bee6c,4))[0],0x5647b0)
  raw=r(0x5647b0,363);self.assertEqual(hashlib.sha256(raw).hexdigest(),'2b3b4c4d7426135cf220bf98032978db522f47d2e753b81cbd97fd667abf69ab')
  d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32);c={i.address:(i.mnemonic,i.op_str)for i in d.disasm(raw,0x5647b0)}
  for a,w in {0x5647d8:('mov','ebp, dword ptr [edi + 4]'),0x5647e6:('mov','edx, dword ptr [esi]'),0x5647e8:('mov','ebx, dword ptr [esi + 0x3310]'),0x5647f8:('cmp','ebx, eax'),0x564831:('mov','edi, dword ptr [eax + 0x14]'),0x564834:('mov','ebx, dword ptr [esi]'),0x56483d:('call','0x4eace0'),0x564864:('mov','edx, dword ptr [esi]'),0x564869:('mov','eax, dword ptr [edi + 0x28]'),0x564890:('mov','edx, dword ptr [esi]'),0x564892:('mov','dword ptr [esi + 0x3cc0], eax'),0x56489f:('push','0x5c'),0x5648aa:('cmp','ebp, dword ptr [edi + 4]'),0x5648d2:('test','al, al'),0x5648d6:('mov','eax, dword ptr [edi + 0x38]')}.items():self.assertEqual(c[a],w)
