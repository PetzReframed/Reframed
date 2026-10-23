import os,struct,unittest
from hashlib import sha256
from pathlib import Path
import pefile
from capstone import Cs,CS_ARCH_X86,CS_MODE_32

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original game')
class HartConstructionEvidence(unittest.TestCase):
 def test_complete_bodies_tables_strings_and_capture_order(self):
  e=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for a,n,h in [(0x4e84b0,243,'60f850821b2fef6b19ac88d96d6847b70d58eb36294da63d84f8e5ccbf9cd0e2'),(0x4e8600,318,'5947e924411ba93406dfc91d558c33a3a64cc104f176127e0e6105c0ba9b3a7f'),(0x4e8b20,215,'cf4801dc738f7c3fc551946505869958a88eec2b99c25b6207d69f022edd462e'),(0x4ccc01,75,'afc3cec4be6c8da44de266fa0bebcc694dd520258535a2f67d064234f267a8bb'),(0x5e0058,40,'50b119a0946fbc29493fca71c4bc77ec6c9d149b96e179ed362351b1d7e5d79d'),(0x5bb6b0,16,'bdfe2a227c8c58de43803da8133265db07f94eefe2b1532d7449fc1500c11b95')]:
   self.assertEqual(sha256(e.get_data(a-0x400000,n)).hexdigest(),h)
  for slot,address in [(0x10,0x4b2670),(0x188,0x4e85b0),(0x190,0x4206d0),(0x1f4,0x4a6e00),(0x2c,0x4a8040),(0x1ac,0x4e8b20),(0x28,0x420c10),(0x4c,0x4a7d00),(0x160,0x420620),(0x208,0x4a83a0),(0x228,0x420970),(0x22c,0x4209a0),(0x238,0x420aa0),(0x23c,0x420ab0)]:self.assertEqual(struct.unpack('<I',e.get_data(0x1bb3d8+slot,4))[0],address)
  self.assertEqual(e.get_data(0xe85b0,5),bytes.fromhex('66b8ce00c3'))
  self.assertEqual(struct.unpack('<I',e.get_data(0x24ad1c,4))[0],0x63e268);self.assertEqual(e.get_data(0x23e268,6),b'ButtA\0')
  self.assertEqual(e.get_data(0x24ad44,27),b'\\Art\\Sprites\\Hart\\Hart.spr\0');self.assertEqual(e.get_data(0x24ad60,6),b'Heart\0')
  ins={i.address:(i.mnemonic,i.op_str)for i in Cs(CS_ARCH_X86,CS_MODE_32).disasm(e.get_data(0xe8600,318),0x4e8600)}
  for address,expected in [(0x4e862f,('mov','edi, dword ptr [esi]')),(0x4e8635,('call','0x4c8f70')),(0x4e863d,('call','dword ptr [edi + 0x1f4]')),(0x4e86f4,('mov','word ptr [edx + 0x112], di')),(0x4e8701,('mov','ebx, dword ptr [esi]')),(0x4e870b,('call','dword ptr [ebx + 0x2c]'))]:self.assertEqual(ins[address],expected)
