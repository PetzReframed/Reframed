"""The version-14 -> 15 Ballz conversion (bug fix: dogs dance to the Music Box).

The authored frames check the directory, payload, and fixed-resource packet.
Installed comparisons reproduce the Petz 4 conversion byte for byte where the
shipped Petz 3 / Petz 5 frame payloads match.
"""
from base64 import b64decode
from hashlib import sha256
import os
import struct
import tempfile
import unittest
from pathlib import Path

from server.petz.assets import AssetError, AssetStore, animation_directory, animation_frames
from server.petz.ballz_version_conversion import CONVERSION, V15_TEXT, ballz_version15
from server.petz.native_fixed_resources import native_fixed_resource_packet
from tests.petz.fixtures.resource_pe import resource_pe
from tools.petz.assets.kinds import Entry
from tools.petz.assets.pe import read_pe, resource_section

PAIRS = ['BONE', 'CLOTHES', 'DIRT', 'GRASS', 'MILK', 'MOUSE', 'SAND', 'STIC', 'TUGS']


def authored_frames():
    legacy_tag = b'PFM_[V3.014] (c) 1997 PF.Magic Inc. (Hi Mom!)\x00'
    converted_tag = b'PFM_[V4.015] (c) 1999 The Learning Company Properties, Inc. (Hi Mom, indeed!)\x00'
    poses = [[[-120, 28, 40], [74, -61, 50]], [[-110, 31, 26], [82, -47, 53]]]
    payload = b''.join(
        struct.pack('<6hH', -2, 4, 8, -7, 11, -13, 0x27)
        + b''.join(struct.pack('<3h2H', *ball, 0x247, 0x100) for ball in pose)
        + struct.pack('<H', 0)
        for pose in poses
    )
    header = bytearray(0xc66)
    struct.pack_into('<4h', header, 0, 0xc66, 14, 14, 2)
    struct.pack_into('<i', header, 0xc, 5)
    struct.pack_into('<5H', header, 38, 25, 70, 2, 3, 5)
    header[0x80:0x88] = b'fixture!'
    old_bhd = bytes(header) + struct.pack('<5i', 0x34, 0x58, 0x34, 0, 0)
    old_bdt = struct.pack('<ih', 0x34 + len(payload), 14) + legacy_tag + payload
    struct.pack_into('<h', header, 4, 15)
    new_bhd = bytes(header) + struct.pack('<5i', 0x54, 0x78, 0x54, 0, 0)
    new_bdt = struct.pack('<ih', 0x54 + len(payload), 15) + converted_tag + payload
    return (old_bhd, old_bdt), (new_bhd, new_bdt), poses


class AuthoredBallzVersionConversionTests(unittest.TestCase):
    def test_rebases_shared_frame_offsets_and_preserves_signed_poses(self):
        (bhd, bdt), expected, poses = authored_frames()
        converted = (ballz_version15('BHD', bhd), ballz_version15('BDT', bdt))
        self.assertEqual(converted, expected)
        sizes, groups = animation_directory(converted[0])
        self.assertEqual(sizes, [25, 70])
        self.assertEqual(groups, [[0x54, 0x78, 0x54], [0, 0]])
        self.assertEqual(animation_frames(converted[1], groups[0], len(sizes)), [poses[0], poses[1], poses[0]])

    def test_packet_exports_rebased_pair_under_its_original_resource_keys(self):
        original, converted, _ = authored_frames()
        template, _ = resource_pe({(10, 1): bytes(4800)})
        module = read_pe(template)
        section = module.sections[module.resource_section]
        entries = [Entry(kind, name, 1033, data=data, rva=section.rva + offset)
                   for kind, name, data, offset in zip(('BHD', 'BDT'), ('DANCE', 'DANCE0'), original, (512, 4096), strict=True)]
        image = template[:section.offset] + resource_section(
            entries, section, module.resource_rva, [], {entry: entry.data for entry in entries}
        )
        container = 'Toyz/Fixture.toy'
        rows = [{'type': entry.type, 'name': entry.name, 'language': '1033',
                 'offset': section.offset + entry.rva - section.rva,
                 'size': len(data), 'sha256': sha256(data).hexdigest(), 'conversion': CONVERSION}
                for entry, data in zip(entries, converted, strict=True)]
        inventory = [{'container': container, 'size': len(image), 'sha256': sha256(image).hexdigest(), 'resources': rows}]
        budget = sum(map(len, converted))
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            for name in ('Catz/Fixture.cat', 'Area/Fixture.env', container):
                path = root / 'Resource' / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(image if name == container else b'')
            store = AssetStore(root)
            packet = native_fixed_resource_packet(store, inventory, 'ballz-fixture', 'Ballz fixture', max_total_bytes=budget)
            self.assertEqual((packet['version'], packet['scope']), (1, 'ballz-fixture'))
            self.assertEqual([mod['container'] for mod in packet['modules']], [container])
            returned = packet['modules'][0]['resources']
            self.assertEqual([b64decode(row['encoded'], validate=True) for row in returned], list(converted))
            self.assertEqual([{key: value for key, value in row.items() if key != 'encoded'} for row in returned], rows)
            with self.assertRaisesRegex(AssetError, 'packet exceeds budget'):
                native_fixed_resource_packet(store, inventory, 'ballz-fixture', 'Ballz fixture', max_total_bytes=budget - 1)

    def test_rejects_already_converted_and_malformed_inputs(self):
        (bhd, bdt), (new_bhd, new_bdt), _ = authored_frames()
        negative_frames = bhd[:0xc] + struct.pack('<i', -1) + bhd[0x10:]
        wrong_size = struct.pack('<i', len(bdt) + 1) + bdt[4:]
        wrong_text = bdt[:6] + b'?' + bdt[7:]
        cases = [('BHD', new_bhd, 'version-14 BHD'), ('BDT', new_bdt, 'version-14 BDT'),
                 ('BHD', bhd[:-4], 'exact BHD frame table'), ('BHD', negative_frames, 'exact BHD frame table'),
                 ('BDT', bdt[:0x33], 'version-14 BDT'), ('BDT', wrong_size, 'version-14 BDT'),
                 ('BDT', wrong_text, 'version-14 BDT'), ('SPR', b'', 'BHD and BDT only')]
        for kind, data, reason in cases:
            with self.subTest(kind=kind, size=len(data), reason=reason), self.assertRaisesRegex(AssetError, reason):
                ballz_version15(kind, data)


def resources(path):
    import pefile

    pe = pefile.PE(str(path), fast_load=True)
    pe.parse_data_directories([pefile.DIRECTORY_ENTRY['IMAGE_DIRECTORY_ENTRY_RESOURCE']])
    out = {}
    for kind in pe.DIRECTORY_ENTRY_RESOURCE.entries:
        for name in kind.directory.entries:
            entry = name.directory.entries[0].data.struct
            out[(str(kind.name or kind.id), str(name.name or name.id))] = pe.get_data(entry.OffsetToData, entry.Size)
    return out


class BallzVersionConversion(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        petz3 = os.environ.get('PETZ3_GAME_DIR')
        petz5 = os.environ.get('PETZ_GAME_DIR')
        if not petz3 or not petz5:
            raise unittest.SkipTest('Petz 3 and Petz 5 installations required')
        p3 = Path(petz3) / 'Resource' / 'Petz 3 Rez.dll'
        p5 = Path(petz5) / 'Resource' / 'Petz 5 Rez.dll'
        music = Path(petz5) / 'Resource' / 'Toyz' / 'Music Box.toy'
        if not all(path.is_file() for path in (p3, p5, music)):
            raise unittest.SkipTest('Petz 3 and Petz 5 installations required')
        cls.p3, cls.p5, cls.music = (resources(path) for path in (p3, p5, music))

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
