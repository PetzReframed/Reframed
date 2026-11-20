import unittest,os,hashlib
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR')
class PersonalityGoalScoringEvidence(unittest.TestCase):
 def test_complete_relationship_lookup_sprite_constructor_and_bitset_helpers(self):
  p=pefile.PE(str(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe'))
  self.assertEqual(hashlib.sha256(p.get_data(1248000,369)).hexdigest(),'effaa537d6caef79baaa6c7ffbd1ef225da256c7abb297360c83e21aa42238e3')
  self.assertEqual(hashlib.sha256(p.get_data(1251168,308)).hexdigest(),'138a5a17c65dffbc9a054b01db9958e416649aa6164af46033e01c4138872150')
  self.assertEqual(hashlib.sha256(p.get_data(1255488,360)).hexdigest(),'89703facffd77f0c3316b71bb3a5610a0e12308f6bcc07d2c76abcc6627df785')
  self.assertEqual(hashlib.sha256(p.get_data(778544,74)).hexdigest(),'2f3a1762dac77779ee1c617d2ef8fbd385a6151986c841bec3a9f382b7b19e9b')
  self.assertEqual(hashlib.sha256(p.get_data(777280,32)).hexdigest(),'4120a2317e629ff580ac15fe9d1308b6e3642f9bfc6f47b2c8b5208dd46dfad8')
