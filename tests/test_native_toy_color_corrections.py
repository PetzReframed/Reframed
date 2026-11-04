"""Original constructor colors and inspected SPR provenance for three color fixes.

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
from petz.assets import PeFile
from petz.ui_assets import decode_ui_sprite

GAME = Path(os.environ.get('PETZ_GAME_DIR', r'D:\Others\Petz 5'))
ROWS = [
 ('Red Pillow', 0x12d0, 2, '34704288e940fe731abbad4d581f83f7a2b118f988b470d2a66bf3b32f8e930b', 'PILL_R1', '6726dd0ee49f4c645bcf35e9530f6543af0ede1f75c3fa9684615131afad0c14'),
 ('Blue Pillow', 0x12d0, 5, '763562674e922ced2c62ebeb47cdbf440dc5de9d6ae25a61ec9690d49b249c80', 'PILL_B1', '1db826fb882be29fb959c0a62d2eb2398b10179eb39d2a37697da6fc7c351ccb'),
 ('Red Feather', 0x1110, 2, '84d0c1c43b2879b68d2b09b4e713663488eae636cbde73f4db821e93961ef63e', 'FTHR_R1', '72947b3fa18ae76da3d8ae591673ecad1255e76840366fa27e926c920928151b'),
 ('Blue Feather', 0x1110, 5, 'a9be775e06b7a443622f9f2f98adffbc584fc9e93ff298d2d0ca2cc0c71636c3', 'FTHR_B1', 'cd8fe7f3288ac98fa3e923a68a0efd36746cef777785b716dd66bcabcebb17f6'),
 ('Blue Tasselled Pillow', 0x12d0, 2, '3924ef822ef623498458eaaedef052b286cb47bd36d2891cf85c723cbe7dc313', 'PILL_S1', 'a2f7961bf4b417f38d3dc494cfe5239064a5d75da825455f356ff5d5f105b638'),
 ('Red And Yellow Circus Ball', 0x1110, 5, '53ba6d7895525ed81235543d189c7dfd36810feaf8472d5a2265bc7101417d0e', 'BALL_C1', '378468eb526610ee4e57906a876d3e3e0ce3a9f68197d65e5881c6119df8333e'),
 ('Striped Circus Ball', 0x1110, 2, 'c556144f423d0efec97fd133386e3aa017fd88d223f85e0fe3742ad742422849', 'BALL_C2', 'f1ac0aef973afffe773da3d7ac122224628088ffa9c88f875669974e4eef809b'),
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
    sequence = [('push', str(color)), ('push', '6'), ('mov', 'ecx, esi'), ('call', 'dword ptr [edx + 0x190]')]
    self.assertTrue(any(ops[i:i+4] == sequence for i in range(len(ops)-3)))
    art = PeFile(path).get('SPR', sprite)
    self.assertEqual(sha256(art).hexdigest(), art_hash)
    self.assertTrue(decode_ui_sprite(art)['RestingA'][0]['indices'])
