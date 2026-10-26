import os,struct,hashlib,unittest
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class DownloadedScriptsEvidence(unittest.TestCase):
 def test_complete_loader_catch_unload_and_frame_wrapper(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for a,n,digest in [(0x47d2f0,1284,'70d8736236d0966e271275cd0bcd67f0ea94afe44a3c811070f71c5ace867ab9'),(0x4534a0,57,'2588e14633f5cc28bbe39a106d9ef41c025f642b48b03e513cecaba250b97cdb'),(0x47d800,259,'2809c4a7fe9d5f94037d3d585e3a03ede3ca832c10bd71aac0f458c28073c854'),(0x596ec0,21,'98133dd8102b07e03bf2060fb4c67c355858f040c7041fbd75fa88cbb5759056'),(0x5da898,32,'bf89aa229d8b9697b8ab5a22bf94e2b05c9e33c794ad43083b0dda1891a24080'),(0x481fb0,196,'f15a0b848fba6aced6ba6ba1a478d9065592c3d6c43bd48a73356a6e54fed0cc'),(0x4ca750,181,'b518e5431b271ee604a7889b923330df3421d8884685a221bab77a446afa35e0'),(0x4efa00,86,'9ff2b825a8bbdc93eccca15c4832166a680fe9e3730a312a362feacb1429a75c')]:self.assertEqual(hashlib.sha256(p.get_data(a-0x400000,n)).hexdigest(),digest)
  d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32);rows=list(d.disasm(p.get_data(0x7d2f0,1284),0x47d2f0));self.assertEqual(rows[-1].address+rows[-1].size,0x47d7f4);self.assertEqual(rows[-1].op_str,'0xc')
  self.assertEqual(struct.unpack('<6I',p.get_data(0x1da898,24)),(0x19930520,3,0x5da8b8,1,0x5da8d0,0))
  self.assertEqual([struct.unpack('<iI',p.get_data(0x1da8b8+i*8,8)) for i in range(3)],[(-1,0),(0,0x596ec0),(-1,0)])
  self.assertEqual(struct.unpack('<5I',p.get_data(0x1da8d0,20)),(0,1,2,1,0x5da8e8))
  self.assertEqual(struct.unpack('<4I',p.get_data(0x1da8e8,16)),(0,0x63abc0,0,0x47d7a2))
  self.assertEqual(p.get_data(0x243778,len(b'PFM_[V2.001] (c) 1997 PF. Magic, Inc. Lets not talk about me.\0')),b'PFM_[V2.001] (c) 1997 PF. Magic, Inc. Lets not talk about me.\0')
