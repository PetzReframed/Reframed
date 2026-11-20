import hashlib,os,unittest
from tests.petz import test_native_breed_startup_values as evidence
@unittest.skipUnless(os.environ.get("PETZ_GAME_DIR"),"Set PETZ_GAME_DIR")
class SavedWriterEvidence(unittest.TestCase):
 def test_complete_base_and_header_writers(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(exe.get_data(0xc9190,0x40)).hexdigest(),'dc9c201894690cca23209dd3f1dafa2730a543fb80ab2ce252a6bde0c989379f')
  self.assertEqual(hashlib.sha256(exe.get_data(0xdc280,0x117)).hexdigest(),'405faf09ffe0640305676280514e65be554147e22ebb4ed31d8d32c9908ae3ad')
  self.assertEqual(hashlib.sha256(exe.get_data(0x57b90,0xf1)).hexdigest(),'0d17d77c4918076f93eae11bc876bef82da6a3b3230482efde2c89e0f13e14d2')
  self.assertEqual(hashlib.sha256(exe.get_data(0x5b910,0x13)).hexdigest(),'e992a2346372cc983cb84940e5286a63495afc3727f963a64f02d66ff47521e4')
 def test_complete_history_and_genes_writers(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(exe.get_data(0xeeb10,0x8e)).hexdigest(),'ed5a143f88835553c328be475236233c6f36e60706b9aea4e9f05b563e370982')
  self.assertEqual(hashlib.sha256(exe.get_data(0xee960,0x8c)).hexdigest(),'c9e6d2e3d9a6e5ffaaa75842c508ba60d6ca74ddf74e0bfb96f0da695270c9d2')
  self.assertEqual(hashlib.sha256(exe.get_data(0xbd310,0xca)).hexdigest(),'995c73738a43210d0de9955572d90c3389ef40f0804c13b4ab02dd825ef2a130')
  self.assertEqual(hashlib.sha256(exe.get_data(0xbdff0,0x47)).hexdigest(),'edf0c166eb64cb1fd1aa08de68eeba31c923b4608ee49ba80ba16169ff29ece5')
  self.assertEqual(hashlib.sha256(exe.get_data(0x133850,0x4e)).hexdigest(),'b1fccf80c33cf167ae0ab7e24ee43c1eb5f63423bb9ec756ba1868c6d0620e31')
  self.assertEqual(hashlib.sha256(exe.get_data(0xbe430,0x60)).hexdigest(),'930a46eca6d479b91857b584e19e1d3002c6ec5dfe0b6ee28ce82af4e96b68cc')
 def test_complete_identity_and_relationships_writers(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(exe.get_data(0x133dd0,0x20f)).hexdigest(),'bd2844fc22fddd60e38f5584980bfcf417f1f43407963a93adede03e2a9a1f56')
  self.assertEqual(hashlib.sha256(exe.get_data(0xef320,0x16c)).hexdigest(),'ca196be27b96e6892f08cc63f21219aec26369be3123889d26c61b2a26ce28a4')
  self.assertEqual(hashlib.sha256(exe.get_data(0xba010,0x30)).hexdigest(),'33899d0b3f7c277473616169309b2be64e651bc4a731d9aa7e66397b3ce1da32')
  self.assertEqual(hashlib.sha256(exe.get_data(0xba340,0x3a)).hexdigest(),'e5521a40c0e55b5c8fad317967e47f8eeac16ca39749cc3560c6b000d72caf5d')
 def test_complete_lnz_and_whole_info_writers(self):
  evidence.NativeBreedStartupValuesTests.setUpClass();exe=evidence.NativeBreedStartupValuesTests.exe
  self.assertEqual(hashlib.sha256(exe.get_data(0xc7580,0xb7)).hexdigest(),'69c13d106796e8ce6d9e1e684ff1d58bbf59cc6ad76200a2e3c2d2337d4ab1f3')
  self.assertEqual(hashlib.sha256(exe.get_data(0x6f4d0,0xab)).hexdigest(),'d5e52f4509a166f88b3fdcb0f1a4912adfa7f37f13e3548f73fd008e087fdb25')
  self.assertEqual(hashlib.sha256(exe.get_data(0x91320,0x3e)).hexdigest(),'539077520d3b1d3681c1a045f3ee2db113954e8449bae338b4f8306312ecef49')
  self.assertEqual(hashlib.sha256(exe.get_data(0xdb450,0x375)).hexdigest(),'50b947645ec75f33168ae94d0d863d82c8e2c782d8e7b0d1e99d58718247e1ef')
