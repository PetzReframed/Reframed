import unittest,os,hashlib,struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class PairingEvidence(unittest.TestCase):
 def test_full_bodies_and_slots(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(1571248,56)).hexdigest(),'31a36191ad9f6236fec036a76835f8c7d885b794866b9a1f3c4282fc72898c18')
  self.assertEqual(struct.unpack('<I',p.get_data(1806816,4))[0],5765552)
  self.assertEqual(hashlib.sha256(p.get_data(1384032,41)).hexdigest(),'9028173799070686f6b7577f102a9dbc3cebad86356131c596b436670e844e1a')
  self.assertEqual(struct.unpack('<I',p.get_data(1806552,4))[0],5578336)
