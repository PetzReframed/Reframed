import hashlib,os,struct,unittest
from pathlib import Path
import pefile,capstone
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class AdoptionSpriteUpdateEvidence(unittest.TestCase):
 def test_complete_bodies_and_canonical_phase_map(self):
  exe=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'));d=capstone.Cs(capstone.CS_ARCH_X86,capstone.CS_MODE_32)
  for va,n,digest in [(0x4dd770,1003,'f294da74d186912f85e10361cc38375730ae1bf792664be9bf7a3717550a5317'),(0x4ddb70,51,'4cfefda0a4fdd5703c0fa3279d6c0c902d0688c22385c784d30a76e5c7602bd0')]:self.assertEqual(hashlib.sha256(exe.get_data(va-0x400000,n)).hexdigest(),digest)
  self.assertEqual(struct.unpack('<3I',exe.get_data(0x1b9e64,12)),(0x4dd770,0x4a7500,0x4ddb70))
  self.assertEqual(struct.unpack('<4I',exe.get_data(0xddb5c,16)),(0x4dd9eb,0x4dd9eb,0x4dda45,0x4ddabc))
  calls=[i.op_str for i in d.disasm(exe.get_data(0xdd770,1003),0x4dd770) if i.mnemonic=='call'];self.assertEqual(calls.count('0x4783f0'),6)
  for target in ['0x4a7070','0x478410','0x4dddc0','0x401b40','0x401220','0x406280','0x4cec20']:self.assertIn(target,calls)
if __name__=='__main__':unittest.main()
