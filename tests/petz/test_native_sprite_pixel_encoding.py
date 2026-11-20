import unittest,os,hashlib
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original executable required')
class SpriteEncodingEvidence(unittest.TestCase):
 def test_complete_encoder_and_unsafe_lookahead_order(self):
  import pefile
  from pathlib import Path
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  body=p.get_data(0x43b420-0x400000,607)
  self.assertEqual(hashlib.sha256(body).hexdigest(),'5ba79d670732f65797e6b8ecb53f905decdff3785009fa2d586e5a51fb7174c8')
  # Opaque path reads index+1 before comparing run length against remaining.
  self.assertEqual(p.get_data(0x43b4c2-0x400000,4),bytes.fromhex('8b448a04'))
  self.assertEqual(p.get_data(0x43b4e4-0x400000,2),bytes.fromhex('3bc7'))
  # Transparent path has the same ordering, including final-frame lookahead.
  self.assertEqual(p.get_data(0x43b563-0x400000,4),bytes.fromhex('8b7cbd00'))
  self.assertEqual(p.get_data(0x43b57f-0x400000,4),bytes.fromhex('3b442410'))
