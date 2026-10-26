import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class SwattingSelectionEvidence(unittest.TestCase):
 def test_original_bodies_slots_constants_and_output_aliases(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:p.get_data(a-0x400000,n)
  for address,size,digest in [(0x579d10,538,'2de433d4a3f773371c6db90c617e6bc7cb2c522342518f50360690a1c132c05c'),(0x579f30,267,'9e248d81c213d70c8995c5ee3f679535677c855f520e7951db939c97dacba55c')]:self.assertEqual(hashlib.sha256(read(address,size)).hexdigest(),digest)
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<II',read(table+0x614,8)),(0x579d10,0x579f30))
  for address,value in [(0x5bf720,.8),(0x5bf718,.45),(0x5a79e0,.3),(0x5ae390,.2),(0x5bf710,-.2),(0x5a9570,.5)]:self.assertEqual(struct.unpack('<d',read(address,8))[0],value)
  d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32);instructions={i.address:(i.mnemonic,i.op_str) for i in d.disasm(read(0x579f30,267),0x579f30)}
  for address,expected in {0x579f33:('lea','edx, [esp + 0x1c]'),0x579f59:('call','dword ptr [eax + 0x3d4]'),0x579f65:('mov','esi, dword ptr [esp + 0xc]'),0x579fe0:('mov','eax, dword ptr [esp + 0x24]'),0x57a02f:('setg','cl')}.items():self.assertEqual(instructions[address],expected)
