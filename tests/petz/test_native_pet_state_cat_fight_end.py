import hashlib,os,struct,unittest
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class CatFightEndEvidence(unittest.TestCase):
 def test_complete_body_descriptor_and_shared_pair_choice(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:p.get_data(a-0x400000,n);raw=read(0x4fa360,197)
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'cbba999e2d3e814fe7ea799e70c9478144bda42a98b8e9a6df7e98ec92e0b8a2');self.assertEqual(struct.unpack('<I',read(0x5bde70,4))[0],0x4fa360)
  c={i.address:(i.mnemonic,i.op_str)for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(raw,0x4fa360)}
  for a,w in {0x4fa392:('call','dword ptr [edx + 0x3a0]'),0x4fa3a0:('call','dword ptr [eax + 0x84]'),0x4fa3aa:('call','dword ptr [edx + 0xbc]'),0x4fa3b9:('call','dword ptr [eax + 0x8b8]'),0x4fa3c5:('call','dword ptr [edx + 0xb4]'),0x4fa3cb:('mov','edi, dword ptr [esi]'),0x4fa3cd:('push','0x18'),0x4fa3cf:('push','0x20'),0x4fa3d1:('call','0x490a00'),0x4fa3dc:('call','dword ptr [edi + 0x820]'),0x4fa3fd:('lea','eax, [esp + 8]'),0x4fa40e:('test','byte ptr [esp + 8], 1'),0x4fa41b:('call','dword ptr [edx + 0x4c0]')}.items():self.assertEqual(c[a],w)
  self.assertEqual(hashlib.sha256(read(0x490a00,38)).hexdigest(),'ddcb005b8e33534416629e51f528fb6a37b3e9fe99ec04c32727a2511698d80a')
