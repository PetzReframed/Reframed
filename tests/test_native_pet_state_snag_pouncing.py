import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class SnagPouncingEvidence(unittest.TestCase):
 def test_complete_body_descriptor_outputs_and_call_order(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(struct.unpack('<I',r(0x5bdd84,4))[0],0x4f73a0)
  raw=r(0x4f73a0,366);self.assertEqual(hashlib.sha256(raw).hexdigest(),'1e03f5cd7d9bbd2f98652940adb94522e8edad471a9e13569d3c451e45179295')
  d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32);c={i.address:(i.mnemonic,i.op_str)for i in d.disasm(raw,0x4f73a0)}
  for a,w in {0x4f73a4:('sub','esp, 8'),0x4f73d8:('mov','ecx, dword ptr [esi + 0x4b1c]'),0x4f73ee:('mov','eax, dword ptr [esi]'),0x4f73f0:('mov','edi, dword ptr [esi + 0x302c]'),0x4f7414:('call','0x480330'),0x4f7443:('mov','edx, dword ptr [esp + 8]'),0x4f7447:('mov','ecx, dword ptr [esi]'),0x4f745b:('call','dword ptr [ecx + 0x90]'),0x4f7473:('call','0x480330'),0x4f7490:('lea','ecx, [esp + 0x10]'),0x4f74a1:('test','byte ptr [esp + 0x10], 1'),0x4f74d2:('mov','ecx, dword ptr [esi + 0x4b1c]'),0x4f74e0:('call','dword ptr [edx + 0x38c]'),0x4f74ea:('push','0x22'),0x4f74ee:('call','0x4d32f0'),0x4f7504:('call','dword ptr [eax + 0x5c]')}.items():self.assertEqual(c[a],w)
