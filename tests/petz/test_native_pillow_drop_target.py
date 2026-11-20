import os,struct,unittest
from pathlib import Path
from hashlib import sha256
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original executable')
class PillowDropEvidence(unittest.TestCase):
 def test_complete_functions_and_vtable_entries(self):
  e=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for a,n,h in [(0x4a0460,195,'7750c2c534582fbcff2aef993d62ad204518c241ed7d18e201820188dba9eef4'),(0x4a88f0,156,'b2c5460660b3233a9de6a9b6e88abf1df9f159b66aa65837c98a914aaf5962db')]:self.assertEqual(sha256(e.get_data(a-0x400000,n)).hexdigest(),h)
  for slot,address in [(0x1a4,0x4a0460),(0x274,0x4a88f0)]:self.assertEqual(struct.unpack('<I',e.get_data(0x1b1d20+slot,4))[0],address)
  for a,s in [(0x64510c,b'UsedA'),(0x6453f4,b'RestingA')]:self.assertEqual(e.get_string_at_rva(a-0x400000),s)
  self.assertEqual(struct.unpack('<d',e.get_data(0x1b5490,8)),(30.,))

 def test_complete_grabbed_and_cursor_adjustment(self):
  e=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for a,n,h in [(0x4a7780,266,'3402453bba6e9f85aa7bf58870dabfaba78e09a3309eb821915f486115085457'),(0x45e940,47,'eae012cad54c3dfe3c992988d2b8738e15d8244ad711cfedbe6e99b32955ef70'),(0x5a9640,3200,'26cd2d197c587092a4338d73adb845a4bde3c1679d60c9c175b34aa84ee1019a')]:self.assertEqual(sha256(e.get_data(a-0x400000,n)).hexdigest(),h)
  for slot,address in [(0x1a0,0x4a7780),(0x3c,0x4a8180),(0x40,0x4a82b0),(0x204,0x420920)]:self.assertEqual(struct.unpack('<I',e.get_data(0x1b1d20+slot,4))[0],address)
