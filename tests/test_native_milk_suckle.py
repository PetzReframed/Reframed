import os,struct,unittest
from pathlib import Path
import pefile

# The Milk Bottle is the suckle target: the suckle filter (54ebc0) accepts only
# adjective 2 = 18, which the Milk Bottle module sets. Plan 94 and State 67 then
# read its EdibleSprite +304 (4ed570) and +308 (4ed620), and its held update
# (4ec930) aligns it to the drinking pet once State 67 has stored the pet at 3ca0.
@unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'),'requires original binaries')
class MilkSuckleEvidence(unittest.TestCase):
 def setUp(self):
  self.root=Path(os.environ['PETZ_GAME_DIR']);self.exe=pefile.PE(str(self.root/'Petz 5.exe'),fast_load=True)
  self.slot=lambda table,offset:struct.unpack('<I',self.exe.get_data(table-0x400000+offset,4))[0]
  self.code=lambda va,n:self.exe.get_data(va-0x400000,n).hex()
 def test_suckle_filter_and_milk_adjective_two(self):
  # 54ebc0: first target's +18c(2) must be 18.
  self.assertIn(bytes.fromhex('8b4f0c6a028b11ff928c01000083f812'),self.exe.get_data(0x54ebc0-0x400000,0x200))
  milk=pefile.PE(str(self.root/'Resource/Toyz/Milk Bottle.toy'))
  # Module +2e4 10001110: InitToyLnzAndScp first, then adjectives 2 = 18, 6 = 0, 7 = 4.
  self.assertEqual(milk.get_data(0x1110,0x47).hex(),'568bf16a0068b43c00008b066864300010ff90180300008a44240884c00f840c0100008b1653576a126a028bceff92900100008b066a006a068bceff90900100008b166a046a07')
 def test_milk_edible_slots_and_pet_sprintf_contrast(self):
  self.assertEqual([self.slot(0x5b0e28,o) for o in range(0x2f0,0x318,4)],[0x4ecc30,0x4ed080,0x4ed1c0,0x4ed290,0x4ed340,0x4ed570,0x4ed620,0x4ed6c0,0x4ed740,0x4edbc0])
  # A Pet's +308 is the sprintf body; the bottle's is a distance.
  for table in (0x5b7e28,0x5b88c0,0x5b92d8):self.assertEqual(self.slot(table,0x308),0x535400)
 def test_hand_distance_and_drinking_held_branch(self):
  # 4ed620: mouse point (4783f0 +2f8/+2fc) first, then +314, the pet's +e8 and +28, GetBallOffset, truncated length.
  self.assertEqual(self.code(0x4ed620,0x9e),'83ec0c535556578bf9e8c2adf8ff8b98f80200008b7424208bcf8ba8fc0200008b86803000008b16894424108b0789542420ff90140300008b542420508bceff92e8000000508b068bceff502881c6b8310000508d4c241c56518b4c2420e8bd7af6ff8b5424148b4424182bd32bc589542420db44242089442420db442420d9c0d8c9d9c2d8cbdec1d9fadddaddd8e84c6c0a005f5e5d5b83c40cc20400')
  # 4ec970: aim targets 3c84/3c90/3c78; byte 3c70 set -> +310 with profile bytes +0, +1 and +c set, +d clear,
  # selectors and cap -1, aims -129; otherwise +300(pet) and +2f8(pet). Both end with +208.
  self.assertEqual(self.code(0x4ec970,0x111),'8b86843c00008d8ee81d000050e85ed2f7ff8b8e903c0000518d8ea01e0000e84cd2f7ff8b96783c00008d8e581f000052e83ad2f7ff8a86703c000084c00f84a50000008b168b2fb87fffffff83c9ff8944242c89442430894424348b8780300000bb01000000894c2420894c2424894c2438885c241d885c241c885c24288bcec644242900894424108d9fb8310000ff9214030000508bcfff95e8000000508b078bcfff5028508d4c241c53518b4c2420e81987f6ff8b3e8d54241c52e8bdb9f8ff05f80200008bce508d44241c5053ff97100300008b068bceff90080200005f5d5b5e83c42cc38b16578bceff92000300008b06578bceff90f80200008b068bceff90080200005f5d5b5e83c42cc3')
 def test_state67_and_plan94_read_the_target_distances(self):
  # State 67 578240: the target's +308(pet) each update; Plan 94 phases 5/21 the target's +304(pet).
  self.assertIn(bytes.fromhex('8b8e8c4a0000568b01ff9008030000'),self.exe.get_data(0x578240-0x400000,0x4ca))
  self.assertRegex(self.exe.get_data(0x56b710-0x400000,0x43e),rb'\xff[\x90-\x97]\x04\x03\x00\x00')

if __name__=='__main__':unittest.main()
