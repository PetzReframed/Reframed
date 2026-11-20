import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class TurningToAngleEvidence(unittest.TestCase):
 def test_complete_body_descriptor_and_branch_capture_order(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(struct.unpack('<I',r(0x5bdf90,4))[0],0x4fca70)
  raw=r(0x4fca70,265);self.assertEqual(hashlib.sha256(raw).hexdigest(),'58d4e256b7d94e5e1a65003432a8d95f8e6bb4bf46b608e95b10bb63502f763a')
  d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32);c={i.address:(i.mnemonic,i.op_str)for i in d.disasm(raw,0x4fca70)}
  for a,w in {0x4fca8b:('mov','al, byte ptr [esp + 0x20]'),0x4fca9a:('mov','edx, dword ptr [esi + 0x3ccc]'),0x4fcaa0:('mov','ecx, dword ptr [esi]'),0x4fcabc:('call','dword ptr [ecx + 0x90]'),0x4fcaca:('mov','ecx, dword ptr [eax + 0x30]'),0x4fcad5:('call','dword ptr [eax + 0x488]'),0x4fcaf0:('cmp','edx, 0x32'),0x4fcb0b:('mov','eax, dword ptr [esi + 0x4b30]'),0x4fcb16:('call','dword ptr [edx + 0x8b8]'),0x4fcb1c:('mov','al, byte ptr [esp + 0x10]'),0x4fcb2a:('call','0x469b80'),0x4fcb35:('lea','eax, [esp + 8]'),0x4fcb3c:('call','dword ptr [edx + 0x4a0]'),0x4fcb46:('test','byte ptr [esp + 8], 1'),0x4fcb4d:('mov','ecx, dword ptr [esi + 0x31f8]'),0x4fcb53:('mov','eax, dword ptr [esi + 0x3ccc]'),0x4fcb5b:('mov','ecx, dword ptr [esi + 0x3d50]'),0x4fcb67:('call','dword ptr [edx + 0x5c]')}.items():self.assertEqual(c[a],w)
