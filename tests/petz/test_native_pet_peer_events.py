import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class PeerEventEvidence(unittest.TestCase):
 def test_full_body_all_events_and_capture_cleanup_pins(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n)
  raw=r(0x502a20,2838);self.assertEqual(hashlib.sha256(raw).hexdigest(),'a07b79d511f85d42179ebbd3706e3450c3c029d09eff0f8ebc5e5164ec3ab1b0')
  table=struct.unpack('<11I',r(0x503538,44));self.assertEqual(table,(0x502a8e,0x503078,0x503068,0x502d5a,0x502e1e,0x502edc,0x502fa2,0x5032ad,0x5033b7,0x502cad,0x50351c))
  self.assertEqual(hashlib.sha256(r(0x503538,91)).hexdigest(),'e66e61bf666824b4445e6c950cb3d09c7fe7ee8f96419e83562b2f90d03c3f86')
  expected={0:0x502a8e,1:0x503078,4:0x503068,38:0x502d5a,39:0x502e1e,40:0x502edc,41:0x502fa2,43:0x5032ad,44:0x5033b7,46:0x502cad}
  self.assertEqual([table[i]for i in r(0x503564,47)],[expected.get(i,0x50351c)for i in range(47)])
  d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32);c={i.address:(i.mnemonic,i.op_str)for i in d.disasm(raw,0x502a20)}
  for a,w in {0x502a35:('sub','esp, 0xe08'),0x502a46:('mov','eax, dword ptr [ebx + 0x24]'),0x502a56:('call','dword ptr [edx + 0x760]'),0x502a5c:('mov','eax, dword ptr [ebx + 0x24]'),0x502a63:('mov','ecx, dword ptr [ebx + 4]'),0x502a73:('mov','edi, dword ptr [ebx + 4]'),0x502d65:('cmp','dword ptr [eax + 0x38], 0x64'),0x50306d:('mov','byte ptr [esi + 0x4911], al'),0x503078:('mov','eax, dword ptr [esp + 0x1c]'),0x503092:('cmp','dword ptr [eax + 0x38], 0x62'),0x50310d:('mov','dword ptr [esp + 0xe1c], edi'),0x503176:('cmp','dword ptr [esp + 0x1c], 2'),0x503207:('mov','dword ptr [esp + 0xe1c], edi'),0x503299:('mov','ecx, dword ptr [esi + 0x3d44]'),0x5032a3:('call','0x52fac0'),0x5032b5:('mov','edi, dword ptr [esi]'),0x5032bf:('call','dword ptr [edi + 0x410]'),0x5032c8:('call','dword ptr [edi + 0x2b8]'),0x503352:('call','0x4ff140'),0x503357:('mov','ecx, dword ptr [esi + 0x3d54]'),0x50336b:('call','dword ptr [edx + 0x14]'),0x5033c7:('push','0x1fc'),0x503415:('call','0x51a460'),0x503533:('ret','8')}.items():self.assertEqual(c[a],w)
