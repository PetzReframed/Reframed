"""Original constructor colors and inspected SPR provenance for color fixes.

Red/Blue Pillow and Red/Blue Feather independently establish adjective6=2/5.
The corrected toys' original art was decoded with the original EXE palette;
no source module or saved color is rewritten.
"""
import os
import unittest
from hashlib import sha256
from pathlib import Path
import pefile
from capstone import Cs, CS_ARCH_X86, CS_MODE_32
from server.petz.assets import PeFile
from server.petz.ui_assets import decode_ui_sprite

GAME = Path(os.environ.get('PETZ_GAME_DIR', r'D:\Others\Petz 5'))
ROWS = [
 ('Red Pillow', 0x12d0, 2, '34704288e940fe731abbad4d581f83f7a2b118f988b470d2a66bf3b32f8e930b', 'PILL_R1', '6726dd0ee49f4c645bcf35e9530f6543af0ede1f75c3fa9684615131afad0c14'),
 ('Blue Pillow', 0x12d0, 5, '763562674e922ced2c62ebeb47cdbf440dc5de9d6ae25a61ec9690d49b249c80', 'PILL_B1', '1db826fb882be29fb959c0a62d2eb2398b10179eb39d2a37697da6fc7c351ccb'),
 ('Red Feather', 0x1110, 2, '84d0c1c43b2879b68d2b09b4e713663488eae636cbde73f4db821e93961ef63e', 'FTHR_R1', '72947b3fa18ae76da3d8ae591673ecad1255e76840366fa27e926c920928151b'),
 ('Blue Feather', 0x1110, 5, 'a9be775e06b7a443622f9f2f98adffbc584fc9e93ff298d2d0ca2cc0c71636c3', 'FTHR_B1', 'cd8fe7f3288ac98fa3e923a68a0efd36746cef777785b716dd66bcabcebb17f6'),
 ('Blue Tasselled Pillow', 0x12d0, 2, '3924ef822ef623498458eaaedef052b286cb47bd36d2891cf85c723cbe7dc313', 'PILL_S1', 'a2f7961bf4b417f38d3dc494cfe5239064a5d75da825455f356ff5d5f105b638'),
 ('Red And Yellow Circus Ball', 0x1110, 5, '53ba6d7895525ed81235543d189c7dfd36810feaf8472d5a2265bc7101417d0e', 'BALL_C1', '378468eb526610ee4e57906a876d3e3e0ce3a9f68197d65e5881c6119df8333e'),
 ('Striped Circus Ball', 0x1110, 2, 'c556144f423d0efec97fd133386e3aa017fd88d223f85e0fe3742ad742422849', 'BALL_C2', 'f1ac0aef973afffe773da3d7ac122224628088ffa9c88f875669974e4eef809b'),
 ('Gold Hoop', 0x12a0, 4, 'f47698019676ca3c92ed688b5bade72fd863879c0dceeeb7b3bab586134b31a4', 'HOOP_G1', '8499e93a0a1d3ca18d1a5579f042a59b48c4df26cc7480cdffcc6414fe686153'),
 ('Silver Hoop', 0x12a0, 4, '5ad92e3cec6d2019d25da796f703a5bc8a15fe6a7b105da4c175e25199558cb1', 'HOOP_S1', 'f47f4f5de05fe63f47ad3101d6dfe65814aa31dbcf24ed7dd1ae133c027fc3a5'),
 ('Gray Dog Food Bowl', 0x1110, 10, '6d038aca79e67fbfc1b1aceeb981010a361a69b26c59d61c4d7c5368506590d0', 'BOWL_D1', '5fdc46c9f38eec4b584f16ab5be59cd0a22e9500e564569f139c2526bd0e86d4'),
 ('White Water Bowl', 0x1110, 0, 'bb79e59fda7743559d948fe975cfa1027d1f71f38d3c101a38548e60f6f18452', 'BOWL_W1', 'a84a91cc53b4a81b9a6c2389ccb9b32ddfec0219d3bc4980217c9aba94d7e159'),
 ('Green Flying Disk', 0x1110, 3, 'a79aeca1d39dc412fca638fa59dd43abc532d09a865124e52fc85bde98cd6663', 'TOSS_G1', '65e6f2494861994ef841faca5526ce34b7517dd36ae48995d8a11d7a61e334e0'),
]

@unittest.skipUnless((GAME / 'Petz 5.exe').is_file(), 'Original Petz 5 installation required')
class ToyColorEvidence(unittest.TestCase):
 def test_original_color_immediates_and_artwork(self):
  md = Cs(CS_ARCH_X86, CS_MODE_32)
  for name, rva, color, module_hash, sprite, art_hash in ROWS:
   with self.subTest(name=name):
    path = GAME / 'Resource/Toyz' / (name + '.toy')
    raw = path.read_bytes()
    self.assertEqual(sha256(raw).hexdigest(), module_hash)
    pe = pefile.PE(data=raw)
    ops = [(i.mnemonic, i.op_str) for i in md.disasm(pe.get_data(rva, 52), 0x10000000+rva)]
    # These adjacent pushes are followed by SetAdjValue +190, not a color inferred from the filename.
    sequence = [('push', hex(color) if color >= 10 else str(color)), ('push', '6'), ('mov', 'ecx, esi'), ('call', 'dword ptr [edx + 0x190]')]
    self.assertTrue(any(ops[i:i+4] == sequence for i in range(len(ops)-3)))
    art = PeFile(path).get('SPR', sprite)
    self.assertEqual(sha256(art).hexdigest(), art_hash)
    self.assertTrue(decode_ui_sprite(art)['RestingA'][0]['indices'])

 def test_original_carpet_colors_and_artwork(self):
  for name, module_hash, sprite, art_hash in [
   ('Blue Carpet', 'ecb07b4bbadd306e7abd3aee67d991023d43b312bd9be238d326fc3a710efd68', 'CRPT_B1', '50702f86f72b5941d37b78985f6ff54ba4c8036e85059c67a4475dbf79fa9143'),
   ('Green Carpet', '954d30214c63d546fca58dc3b83cf6aef1412e107a613e7254648f6fc896dbf4', 'CRPT_G1', '207a43af2452930898f9ffbbe85c374b646c4c82427cb92931b2e16db896cf5a'),
  ]:
   with self.subTest(name=name):
    path = GAME / 'Resource/Toyz' / (name + '.toy')
    raw = path.read_bytes()
    self.assertEqual(sha256(raw).hexdigest(), module_hash)
    pe = pefile.PE(data=raw)
    # Both original modules assign blue 5 through SetAdjValue(6).
    self.assertEqual(pe.get_data(0x1138, 12), bytes.fromhex('6a056a068bceff9090010000'))
    art = PeFile(path).get('SPR', sprite)
    self.assertEqual(sha256(art).hexdigest(), art_hash)
    self.assertTrue(decode_ui_sprite(art)['RestingA'][0]['indices'])
