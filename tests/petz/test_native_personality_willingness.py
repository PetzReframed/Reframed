import os, unittest, hashlib, struct
from pathlib import Path
import pefile
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'Set PETZ_GAME_DIR for original evidence')
class NativePersonalityWillingnessTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  raw=(Path(os.environ['PETZ_GAME_DIR'])/'Petz 5.exe').read_bytes()
  assert hashlib.sha256(raw).hexdigest()=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'
  cls.pe=pefile.PE(data=raw)
 def read(self,a,n):return self.pe.get_data(a-0x400000,n)
 def test_complete_willingness_and_relationship_bodies(self):
  self.assertEqual(hashlib.sha256(self.read(5438672,41)).hexdigest(),'eabbb3816a02bf78c8c892f24b8108920f11044d53ea0db9d79b6b98f3a97afb')
  self.assertEqual(hashlib.sha256(self.read(5438720,287)).hexdigest(),'a0b26cf7687a08d29b4a90615902496f58d2775024fd6c17ecfa6b1ebff92bdf')
  self.assertEqual(hashlib.sha256(self.read(5448656,196)).hexdigest(),'6dc76feaee8fa9f9a276c90d1f0d7056a90ae15b4b49cebdc0ab30a121e6c724')
  self.assertEqual(hashlib.sha256(self.read(5445792,632)).hexdigest(),'ba7fde0972fe01dd2b5d2b4bd54985df937427a92ffd2f4cda29e344107fe85e')
  self.assertEqual(self.read(0x5b684c,4),bytes.fromhex("32000000"))

 def test_original_cleanup_removes_empty_relationship_categories(self):
  #531b20's neutral-value cleanup destroys the category row, decrements the
  #published category count, and compacts following rows when its index count0.
  self.assertEqual(hashlib.sha256(self.read(0x531c4e,0x55)).hexdigest(),'209a00bfcf60537c713224f055d340c22106f566049650cfc48cab0a34cc0435')
  self.assertEqual(self.read(0x531c51,8),bytes.fromhex('8b4c030885c9754a'))

