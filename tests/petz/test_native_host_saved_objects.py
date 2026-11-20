import hashlib, os, struct, unittest
from pathlib import Path
import pefile

@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'original installation required')
class NativeHostSavedObjectsEvidence(unittest.TestCase):
 def setUp(self): self.pe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
 def data(self,a,n): return self.pe.get_data(a-0x400000,n)
 def test_complete_load_reserve_and_default_row_bodies(self):
  for a,n,digest in [(0x4c15d0,767,'43f4755bd66d6c071fefe636c472211e688d7b4a88625d2de5aa28cb1f32d6f8'),(0x4c2530,394,'8bca73decfa94a538695919602be4d042fab49380a9ed2a534c9d5d760602bd1'),(0x4c27d0,50,'acaa7b5778835682377dcd1d680ca6589d49fc95222afd48d4d04e826f417349')]:
   self.assertEqual(hashlib.sha256(self.data(a,n)).hexdigest(),digest,hex(a))
 def test_single_vector_unwind_and_normal_retirement(self):
  self.assertEqual(struct.unpack('<8I',self.data(0x5ddda8,32)),(0x19930520,1,0x5dddc8,0,0,0,0,0))
  self.assertEqual(struct.unpack('<iI',self.data(0x5dddc8,8)),(-1,0x599cc0))
  self.assertEqual(self.data(0x599cc0,11),bytes.fromhex('8d8dd4feffffe99584eeff'))
  self.assertEqual(self.data(0x482160,26),bytes.fromhex('568bf18b0685c0740f50e8711efeff83c404c706000000005ec3'))
 def test_names_hole_branch_and_restoration_order(self):
  for a,value in [(0x646114,b'Hole'),(0x5b68f4,b"Host %s's ListSize"),(0x5b6908,b"Host %s's AlpoInfo")]:self.assertEqual(self.data(a,len(value)+1),value+b'\0')
  for a,target in [(0x4c1756,0x463600),(0x4c175f,0x59430c),(0x4c1789,0x4a6ff0),(0x4c17fe,0x59430c),(0x4c1855,0x59430c),(0x4c1892,0x4098f0)]:self.assertEqual(a+5+struct.unpack('<i',self.data(a+1,4))[0],target)
  for a,value in [(0x4c177a,'668b84030c020000'),(0x4c1799,'ff522c'),(0x4c17ad,'ff9290010000'),(0x4c17c7,'ff92d8020000'),(0x4c17d9,'ff500c'),(0x4c17e3,'ff5214'),(0x4c1866,'ff9200010000')]:self.assertEqual(self.data(a,len(bytes.fromhex(value))),bytes.fromhex(value))
