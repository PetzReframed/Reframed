import hashlib,json,os,re,struct,unittest
from pathlib import Path
import pefile
ROOT=Path(__file__).parents[2]
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class GoalManagerCandidatesEvidence(unittest.TestCase):
 def test_full_candidate_growth_row_constructor_assignment_and_destructor(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for start,end,digest in [
   (0x51c450,0x51c867,'b8236e6981bc5cadecff9aae19d394f1576a6a2da3d8e1cfe16178cde52aa5de'),
   (0x51ce60,0x51cfb7,'6273c9bbea79609f5afa65be7ebbecec47097155295b9a24acc6c6e19a153b03'),
   (0x51cfc0,0x51d09e,'20c82ddd53b40c2b3ae0fa58d9503ab5ef698281b6a87088cdbaec79e36199b8'),
   (0x51ab50,0x51ac1f,'caba3ee27fa589aa061baf0fde4d7f6fc786ea85dc37350a2a43a6b20f3ae38b'),
   (0x51ad30,0x51adef,'d450c27160d227eed0e2ffe406baebc0f19624a06345298bb459fefc7d2c82ac'),
   (0x4cfc70,0x4cfc8e,'a47ef5840c85e7428eb4c1bce2aad2a63a1a2012420477ee6a6d8a87a6ba0300'),
   (0x51c870,0x51c874,'07ad3a50b1c271e07fb57fb47d2f0e77f3342d41bfa410990cb1320a45035fb2'),
   (0x53ccf0,0x53ccf5,'da7ebd12e9ab7d16927dce56ffa7104307477925d4350ce4d29d5f0b23399cb9'),
  ]:self.assertEqual(hashlib.sha256(p.get_data(start-0x400000,end-start)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<2I',p.get_data(0x1bf1b4,8)),(0x4cfc70,0x51ad20))
  self.assertEqual(struct.unpack('<d',p.get_data(0x1a9588,8))[0],0.02);self.assertEqual(struct.unpack('<d',p.get_data(0x1a9540,8))[0],1.0)
 def test_all31_zero_filters_are_exact_original_descriptor_slots(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));text=(ROOT/'web/petz/native-behavior-registry-data.js').read_text();rows=json.JSONDecoder().raw_decode(text[text.index('{'):])[0]['goal']
  actual={row['vtable'] for row in rows if struct.unpack('<I',p.get_data(row['vtable']-0x400000+12,4))[0]==0x53ccf0}
  source=(ROOT/'web/petz/native-goal-manager-candidates.js').read_text();literal=re.search(r'zeroFilters=new Set\(\[([^]]+)\]',source).group(1);implemented={int(value,16) for value in literal.split(',')}
  self.assertEqual(len(actual),31);self.assertEqual(implemented,actual)
