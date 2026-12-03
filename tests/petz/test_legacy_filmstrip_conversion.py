"""Legacy animation conversion, checked through the independent SPR decoder."""
import json
from pathlib import Path
import struct
import unittest

from server.petz.assets import AssetError, PeFile
from server.petz.legacy_filmstrip import (decode_legacy_filmstrip, legacy_filmstrip_images,
                                 legacy_filmstrip_sprite)
from server.petz.ui_assets import decode_ui_sprite
from tools.petz.assets.source import game_file


def film(rows, width=3, height=2, pixels=None):
    stride = (width + 3) & ~3
    if pixels is None:
        pixels = bytes([1, 253, 2, 99, 3, 4, 5, 99])
    records = b''.join(struct.pack('<4h4h16sII', -2, 3, width - 2, height + 3,
                                   0, 0, 600, 600, name.encode(), flags, 0)
                       for name, flags in rows)
    assert len(pixels) == stride * height
    return struct.pack('<I4H', 101, len(rows), width, height, 0) + records, pixels


class LegacyFilmstripConversionTests(unittest.TestCase):
    def test_named_groups_keep_order_bounds_and_duplicate_terminal_frames(self):
        header, pixels = film([('DroppedA', 2), ('', 4), ('RestingA', 7)])
        result = decode_ui_sprite(legacy_filmstrip_sprite(header, pixels))
        self.assertEqual(list(result), ['DroppedA', 'RestingA'])
        self.assertEqual([len(frames) for frames in result.values()], [2, 1])
        self.assertEqual(result['DroppedA'][0], result['DroppedA'][1])
        for frame in [*result['DroppedA'], *result['RestingA']]:
            self.assertEqual(frame, {'left': -2, 'top': 3, 'width': 3, 'height': 2,
                                     'indices': [3, 4, 5, 1, None, 2]})
        # Drawing conversion cannot replace the retained legacy placement rect.
        self.assertEqual(struct.unpack_from('<4h', header, 20), (0, 0, 600, 600))

    def test_blank_frames_before_and_after_the_art_keep_their_place_in_the_group(self):
        header, pixels = film([('OnscreenA', 2), ('', 0), ('', 4)])
        header = bytearray(header)
        for index in (0, 2):
            struct.pack_into('<4h', header, 12 + index * 40, 0, 0, 0, 0)
        spr = legacy_filmstrip_sprite(bytes(header), pixels)
        records = 8 + len('OnscreenA') + 10
        first, visible, last = [struct.unpack_from('<4h2H3I', spr, records + i * 24) for i in range(3)]
        self.assertEqual(first, (0, 0, 0, 0, 0, 0, 0, 0, 5))
        self.assertEqual(visible[6:], (0, 0, 1))
        payload_size = struct.unpack_from('<I', spr, records + 3 * 24)[0]
        self.assertEqual(last[6:], (payload_size, 6, 5))
        frames = decode_ui_sprite(spr)['OnscreenA']
        self.assertEqual([f['indices'] for f in frames], [[], [3, 4, 5, 1, None, 2], []])
        for offset, fmt, bad in ((10, 'H', 1), (12, 'I', 1), (16, 'I', 1), (20, 'I', 1)):
            with self.subTest(offset=offset), self.assertRaises(AssetError):
                malformed = bytearray(spr)
                struct.pack_into('<' + fmt, malformed, records + offset, bad)
                decode_ui_sprite(bytes(malformed))

    def test_runs_split_at_128_and_rows_preserving_all_opaque_palette_values(self):
        width = 385
        bottom = bytes([253] * 128 + [255] * 128 + [0] * 129)
        top = bytes([1] * 128 + [253] * 128 + [252] * 129)
        header, pixels = film([('AwayA', 7)], width, 2, bottom + b'xyz' + top + b'xyz')
        result = decode_ui_sprite(legacy_filmstrip_sprite(header, pixels))['AwayA'][0]
        self.assertEqual(result['indices'], [None if x == 253 else x for x in top + bottom])

    def test_unrepresentable_groups_fail_instead_of_inventing_animation(self):
        for rows in [[('', 6)], [('A', 2)], [('A', 2), ('B', 4)],
                     [('A', 6), ('a', 6)], [('A', 14)]]:
            with self.subTest(rows=rows), self.assertRaises(AssetError):
                legacy_filmstrip_sprite(*film(rows))

    def test_all_imported_toy_frames_keep_exact_group_lengths_and_pixels(self):
        root = Path(__file__).resolve().parents[2]
        if not game_file('manifest.json').is_file():
            self.skipTest('The built asset directory (python -m tools.petz.assets build) is missing')
        from tests.petz.legacy_downloads import legacy_downloads
        count = toys = groups = 0
        for row in legacy_downloads(root):
            if not row['destination'].endswith('.toy'):
                continue
            path = game_file() / row['destination']
            self.assertTrue(path.exists(), str(path))
            pe = PeFile(path)
            toys += 1
            for resource in pe.resources:
                if resource.kind != 'FLH':
                    continue
                with self.subTest(toy=path.name, resource=resource.name):
                    header, pixels = pe.get('FLH', resource.name), pe.get('FLM', resource.name)
                    original = decode_legacy_filmstrip(header, pixels)['frames']
                    images = legacy_filmstrip_images(header, pixels)
                    converted = decode_ui_sprite(legacy_filmstrip_sprite(header, pixels))
                    start = 0
                    for name, frames in converted.items():
                        self.assertEqual(original[start]['name'], name)
                        end = next(i for i in range(start, len(original)) if original[i]['flags'] & 4)
                        self.assertEqual(len(frames), end - start + 1)
                        for old, new in zip(images[start:end + 1], frames, strict=True):
                            self.assertEqual(new, {key: old[key] for key in new})
                        start = end + 1
                    self.assertEqual(start, len(original))
                    count += start
                    groups += len(converted)
        self.assertGreaterEqual(toys, 12)
        self.assertGreaterEqual(count, 1658)
        self.assertGreater(groups, 100)


if __name__ == '__main__':
    unittest.main()
