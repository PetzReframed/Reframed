import hashlib,os,struct,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class MaltoScriptEvidence(unittest.TestCase):
 def test_original_plan_and_actor_entry(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));read=lambda a,n:p.get_data(a-0x400000,n)
  for a,n,h in [(0x55f560,223,'0674f8ecb86133f899e7beb436705102a918f8543583a1e2c1e62d20f19b360c'),(0x4f5060,134,'8f6cad40446e0cdb5e906f1180f19b911c325cbb11a4e1cd586d0a8da98bf2a8')]:self.assertEqual(hashlib.sha256(read(a,n)).hexdigest(),h)
  self.assertEqual(struct.unpack('<I',read(0x5bed68+4,4))[0],0x55f560)
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:self.assertEqual(struct.unpack('<I',read(table+0x6e4,4))[0],0x4f5060)
