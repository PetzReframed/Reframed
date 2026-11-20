import os,hashlib,struct,unittest
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class WeatherUpdateEvidence(unittest.TestCase):
 def test_original_weather_phase_bodies_and_slots(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(983728,224)).hexdigest(),'aae551d65cd3b709b11801a00c826728fafcfd599be2818908bd388cbeebc362')
  self.assertEqual(hashlib.sha256(p.get_data(986048,101)).hexdigest(),'86ea063f16bd309a8b885c7cfb8a418fb71c5617fcbcae4f38a3481c35b1f6c4')
  self.assertEqual(hashlib.sha256(p.get_data(985904,50)).hexdigest(),'498fccd1daf6e0d13cc89ddd5edea2608d0f8523b8c2c3f32fbfffa0eff97542')
  self.assertEqual(hashlib.sha256(p.get_data(134032,31)).hexdigest(),'11283bf46193a66e2586befb6d8e2cb6619007f64abe88160e4837a97864b0fb')
  self.assertEqual(struct.unpack('<III',p.get_data(1821708,12)),(0x4a7070,0x4a7500,5178032))
  self.assertEqual(struct.unpack('<III',p.get_data(1822560,12)),(0x4a7070,0x4a7500,5178032))
  self.assertEqual(struct.unpack('<III',p.get_data(1824264,12)),(0x4a7070,0x4a7500,5180352))
  self.assertEqual(struct.unpack('<III',p.get_data(1825116,12)),(0x4a7070,0x4a7500,5180352))
  self.assertEqual(struct.unpack('<I',p.get_data(1821816,4))[0],4882592)
  self.assertEqual(struct.unpack('<I',p.get_data(1822264,4))[0],4882288)
  self.assertEqual(struct.unpack('<I',p.get_data(1822456,4))[0],4328336)
  self.assertEqual(struct.unpack('<I',p.get_data(1822668,4))[0],4882592)
  self.assertEqual(struct.unpack('<I',p.get_data(1823116,4))[0],4882288)
  self.assertEqual(struct.unpack('<I',p.get_data(1823308,4))[0],4328336)
  self.assertEqual(struct.unpack('<I',p.get_data(1824372,4))[0],4882592)
  self.assertEqual(struct.unpack('<I',p.get_data(1824820,4))[0],4882288)
  self.assertEqual(struct.unpack('<I',p.get_data(1825012,4))[0],4328336)
  self.assertEqual(struct.unpack('<I',p.get_data(1825224,4))[0],4882592)
  self.assertEqual(struct.unpack('<I',p.get_data(1825672,4))[0],4882288)
  self.assertEqual(struct.unpack('<I',p.get_data(1825864,4))[0],4328336)
