import os,unittest
from pathlib import Path
from hashlib import sha256
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'original EXE required')
class ShellTranslationEvidence(unittest.TestCase):
 def test_full_bodies_and_original_file_names(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  for address,size,digest in [(4698560, 115, '64a55244f2a077aadaf1d26c42a2aaf01fa073e2a57cee319c59743c77baf6f1'), (4697872, 388, '3b9fc93840603edc3e9a93d238b07012154780517656cd6300072514b70549ae')]:self.assertEqual(sha256(p.get_data(address-0x400000,size)).hexdigest(),digest)
  self.assertEqual(p.get_data(0x241ac0,64).split(b'\0')[0],b'\\Resource\\translationkit.txt')
  self.assertEqual(p.get_data(0x241a9c,64).split(b'\0')[0],b'\\Resource\\translationkitunicode.txt')
