"""The version-14 -> 15 Ballz conversion (bug fix: dogs dance to the Music Box).

The converter must reproduce what the Petz 4 conversion did to every shipped
Petz 3 frame file: every Petz 3 / Petz 5 pair whose frames are unchanged is
rebuilt byte for byte. The original installations are read, never changed.
"""
import os
import struct
import unittest
from pathlib import Path
import pefile
from server.petz.assets import AssetError
from server.petz.ballz_version_conversion import ballz_version15, V15_TEXT

P3 = Path(os.environ.get('PETZ3_GAME_DIR', '')) / 'Resource' / 'Petz 3 Rez.dll'
P5 = Path(os.environ.get('PETZ_GAME_DIR', '')) / 'Resource' / 'Petz 5 Rez.dll'
MUSIC = Path(os.environ.get('PETZ_GAME_DIR', '')) / 'Resource' / 'Toyz' / 'Music Box.toy'
PAIRS = ['BONE', 'CLOTHES', 'DIRT', 'GRASS', 'MILK', 'MOUSE', 'SAND', 'STIC', 'TUGS']


def resources(path):
    pe = pefile.PE(str(path), fast_load=True)
    pe.parse_data_directories([pefile.DIRECTORY_ENTRY['IMAGE_DIRECTORY_ENTRY_RESOURCE']])
    out = {}
    for kind in pe.DIRECTORY_ENTRY_RESOURCE.entries:
        for name in kind.directory.entries:
            entry = name.directory.entries[0].data.struct
            out[(str(kind.name or kind.id), str(name.name or name.id))] = pe.get_data(entry.OffsetToData, entry.Size)
    return out


@unittest.skipUnless(P3.exists() and P5.exists() and MUSIC.exists(), 'Petz 3 and Petz 5 installations required')
class BallzVersionConversion(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.p3, cls.p5, cls.music = resources(P3), resources(P5), resources(MUSIC)

    def test_reproduces_every_shipped_conversion(self):
        bdts = 0
        for name in PAIRS:
            self.assertEqual(ballz_version15('BHD', self.p3[('BHD', name)]), self.p5[('BHD', name)], name)
            for kind, part in self.p3:
                if kind == 'BDT' and part.startswith(name) and part[len(name):].isdigit():
                    self.assertEqual(ballz_version15('BDT', self.p3[(kind, part)]), self.p5[(kind, part)], part)
                    bdts += 1
        self.assertEqual(bdts, 25)
        # Every shipped version-15 BDT carries the same header text.
        texts = {data[6:6 + len(V15_TEXT)] for (kind, _), data in self.p5.items() if kind == 'BDT'}
        self.assertEqual(texts, {V15_TEXT})

    def test_music_box_dog_frames(self):
        bhd, bdt = self.music[('BHD', '_DOG_MBOX_H1')], self.music[('BDT', '_DOG_MBOX_H10')]
        new_bhd, new_bdt = ballz_version15('BHD', bhd), ballz_version15('BDT', bdt)
        self.assertEqual(struct.unpack_from('<4h', new_bhd, 0), (0xc66, 14, 15, 67))  # 67 balls, as the dog
        self.assertEqual(struct.unpack_from('<32i', new_bhd, 0xc66), tuple(v + 32 for v in struct.unpack_from('<32i', bhd, 0xc66)))
        self.assertEqual(new_bhd[:4] + new_bhd[6:0xc66], bhd[:4] + bhd[6:0xc66])
        self.assertEqual(struct.unpack_from('<ih', new_bdt, 0), (len(bdt) + 32, 15))
        self.assertEqual(new_bdt[0x54:], bdt[0x34:])

    def test_refuses_anything_but_version_14(self):
        for kind, data in [('BHD', self.p5[('BHD', 'BONE')]), ('BDT', self.p5[('BDT', 'BONE0')]), ('SPR', b'')]:
            with self.assertRaises(AssetError):
                ballz_version15(kind, data)


if __name__ == '__main__':
    unittest.main()
