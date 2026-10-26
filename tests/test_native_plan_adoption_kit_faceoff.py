import hashlib,os,struct,unittest
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class AdoptionKitFaceoffPlanEvidence(unittest.TestCase):
 def test_complete_body_tables_and_scratch(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:p.get_data(a-0x400000,n);raw=read(0x5527c0,534)
  self.assertEqual(hashlib.sha256(raw).hexdigest(),'4eb201330923aa1d92f322d9e862a7f632d3ccbdaab6ca78fdfad03daf8ba97d')
  self.assertEqual(hashlib.sha256(read(0x5529d8,37)).hexdigest(),'18013d79693e9ced8969877dfdc7eae385fdd603e6aa44c835d22edeec33e0dd')
  self.assertEqual(struct.unpack('<I',read(0x5bec1c,4))[0],0x5527c0)
  self.assertEqual(list(read(0x5529f0,13)),[0,5,5,5,1,5,5,5,2,5,3,5,4])
  c={i.address:(i.mnemonic,i.op_str)for i in capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32).disasm(raw,0x5527c0)}
  for a,w in {0x5527c0:('sub','esp, 8'),0x5527ef:('mov','dword ptr [esp + 0x18], ecx'),0x552836:('call','dword ptr [edx + 0x318]'),0x55285d:('mov','eax, dword ptr [ebx + 0xc]'),0x552863:('cmp','ebp, eax'),0x552897:('call','dword ptr [edx + 4]'),0x552961:('cmp','edx, 0x4b'),0x55298c:('mov','edi, dword ptr [eax + 0x14]'),0x55298f:('mov','ebx, dword ptr [esi]'),0x5529a7:('mov','esi, dword ptr [esi + 0x3d50]'),0x5529d3:('ret','8')}.items():self.assertEqual(c[a],w)
