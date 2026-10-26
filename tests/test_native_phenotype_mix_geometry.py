import os,unittest,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original executable')
class GeometryEvidence(unittest.TestCase):
 def test_complete_geometry_and_whisker_bodies_and_slots(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for address,size,digest,slot in [(0x487e30,413,'8763413b0fea60713dd3dc3289a790756420d231f88f99f2da7b8effc7d30a65',0x68),(0x487fd0,173,'83b5160ff22c8cd777751c081d49b186376f95e5ff9454f45bd0928a7a2fff52',0x8c)]:
   self.assertEqual(hashlib.sha256(p.get_data(address-0x400000,size)).hexdigest(),digest)
   self.assertEqual(struct.unpack('<I',p.get_data(0x1aa99c+slot,4))[0],address)
 def test_displacement_reload_and_byte_append_exact_instructions(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(p.get_data(0x87fee,16),bytes.fromhex('8bc733db2bc58db51400010089442410'))
  self.assertEqual(p.get_data(0x8804a,11),bytes.fromhex('8b4c241083c60c894431f8'))
  self.assertEqual(p.get_data(0x88066,8),bytes.fromhex('885c01048b284543'))
