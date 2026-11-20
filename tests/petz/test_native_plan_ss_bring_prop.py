import unittest,os,hashlib,struct
from pathlib import Path
from server.petz.assets import PeFile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original EXE required')
class PlanSSBringPropEvidence(unittest.TestCase):
 def test_complete_body_phase_tables_and_descriptor(self):
  p=PeFile(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe')
  def data(a,n):
   o=p.rva_offset(a-0x400000,n);return p.data[o:o+n]
  self.assertEqual(hashlib.sha256(data(0x56a2e0,1632)).hexdigest(),'998e2a29c1149d80a2973622a8eb32f28292941bffdd60c5bf1ae71c16bc1510')
  self.assertEqual(hashlib.sha256(data(0x56a940,81)).hexdigest(),'b19d7dc3cec1c57a595cb9649b87f9bf28582a5ded59354792aea5479e5c0b8d')
  self.assertEqual(struct.unpack('<I',data(0x5befe8+4,4))[0],0x56a2e0)
  table=struct.unpack('<10I',data(0x56a940,40));cases=data(0x56a968,41)
  self.assertEqual({i:table[x] for i,x in enumerate(cases) if x!=9},{0:0x56a359,1:0x56a4be,4:0x56a5b3,8:0x56a6c9,12:0x56a6e3,36:0x56a736,37:0x56a880,38:0x56a324,40:0x56a8e1})
