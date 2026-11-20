import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class DropZoneEvidence(unittest.TestCase):
 def test_complete_body_descriptor_and_nine_phase_dispatch(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));r=lambda a,n:p.get_data(a-0x400000,n)
  self.assertEqual(struct.unpack('<I',r(0x5beacc,4))[0],0x558a10)
  raw=r(0x558a10,399);self.assertEqual(hashlib.sha256(raw).hexdigest(),'ef7c11a430c580db3d35b196f0be764fc1aa7f2403c24c4f1fb26b04b55d497f')
  table=r(0x558ba0,36);self.assertEqual(hashlib.sha256(table).hexdigest(),'036791246b4215f10f8ce23348ae960401bd44f38deb3e22db51d681816375f1')
  self.assertEqual(struct.unpack('<9I',table),(0x558a78,0x558afe,0x558abe,0x558abe,0x558b2a,0x558abe,0x558abe,0x558abe,0x558b52))
  code={i.address:(i.mnemonic,i.op_str)for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(raw,0x558a10)}
  for a,w in {0x558a42:('mov','eax, dword ptr [edi + 0x28]'),0x558a85:('mov','ecx, dword ptr [esi + 0x3e04]'),0x558a92:('mov','eax, dword ptr [esi + 0x4b74]'),0x558aab:('mov','edx, dword ptr [esi]'),0x558b10:('cmp','dword ptr [edi + 0x40], 0xa'),0x558b3b:('test','al, al'),0x558b47:('call','dword ptr [edx + 0x678]'),0x558b9c:('ret','8')}.items():self.assertEqual(code[a],w)
