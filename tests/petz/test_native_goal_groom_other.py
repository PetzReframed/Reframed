import hashlib,os,struct,unittest
from pathlib import Path
import capstone,pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class GroomOtherEvidence(unittest.TestCase):
 def test_original_goal_and_shared_pair_coordinator(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:p.get_data(a-0x400000,n)
  for address,size,digest in [(0x53fe00,64,'72f6cc6159adab404bc9d723e032040dbb2722ef9d0ab82d4e48c109debfe9f3'),(0x551770,224,'0d81fb7f3fe97dfd1eaa5101d9d219ab4b4d99d58e57e50d7116ed2f4d4dacad')]:self.assertEqual(hashlib.sha256(read(address,size)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<I',read(0x5be4e8+4,4))[0],0x53fe00)
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',read(table+0x80c,4))[0],0x551770)
  d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32);code={i.address:(i.mnemonic,i.op_str) for i in d.disasm(read(0x53fe00,64),0x53fe00)}
  for address,expected in {0x53fe1f:('push','-2'),0x53fe21:('push','0x156'),0x53fe2f:('push','0x155'),0x53fe37:('call','dword ptr [edx + 0x804]')}.items():self.assertEqual(code[address],expected)
