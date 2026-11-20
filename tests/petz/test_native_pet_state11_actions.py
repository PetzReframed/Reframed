import os,struct,unittest
from pathlib import Path
from hashlib import sha256
from server.petz.assets import PeFile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original EXE required')
class State11ActionsEvidence(unittest.TestCase):
 def test_complete_bodies_and_root_slots(self):
  p=PeFile(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe')
  def read(a,n):
   o=p.rva_offset(a-0x400000,n);return p.data[o:o+n]
  for a,n,h in [(0x50b560,327,'e3dd087bd83e463fb5b0f8012aa9ddf360ae72b68e91a3329514437443e17e99'),(0x50ba00,49,'e58035e059ea4f1ab41dffd678867df0249cd2f685917c00bdf135c6bc234b63')]:self.assertEqual(sha256(read(a,n)).hexdigest(),h)
  for table in [0x5b7e28,0x5b88c0,0x5b92d8]:
   for slot,address in [(0x4e4,0x50b560),(0x4ec,0x50ba00)]:self.assertEqual(struct.unpack('<I',read(table+slot,4))[0],address)
