import base64
from hashlib import sha256
import os
from pathlib import Path, PureWindowsPath
import struct
import unittest
from unittest.mock import patch
from server.petz.assets import AssetError, PeFile
from server.petz.import_assets import load_project_assets
from server.petz.native_sound_resources import native_sound_resource_packet
from server.petz.native_sound_inventory import INVENTORY
from server.petz.native_texture_resources import native_startup_resource_packet

class NativeSoundResourcesTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.assets = load_project_assets()

    def test_all_original_wave_bytes_and_module_boundaries(self):
        # Petz 5 Rez.dll is the base module; its 18 cursor WAVs (kiss, fur,
        # gesture, whistle) are found there before the WAV module walk.
        expected = {'cat': [('Catz 5 Snd.dll', 436, 3170813)], 'dog': [('Dogz 5 Snd.dll', 618, 4156934)],
                    'common': [('Petz 5 Snd.dll', 171, 6998126), ('Petz 5 Rez.dll', 18, 99082)]}
        for kind, modules in expected.items():
            packet = native_sound_resource_packet(self.assets, kind)
            self.assertEqual(packet['scope'], f'sound-playback-{kind}')
            self.assertEqual([m['container'] for m in packet['modules']], [m[0] for m in modules])
            for module, (_container, count, size) in zip(packet['modules'], modules):
                self.assertEqual(len(module['resources']), count)
                self.assertEqual(sum(row['size'] for row in module['resources']), size)
                original = self.assets.pe(self.assets.resource_root / module['container']).data
                for row in module['resources']:
                    data = base64.b64decode(row['encoded'])
                    self.assertEqual(data, original[row['offset']:row['offset'] + row['size']])
                    self.assertEqual(row['type'], 'WAV')
                    self.assertEqual(data[:4], b'RIFF')
                    self.assertEqual(data[8:12], b'WAVE')
                    self.assertEqual(sha256(data).hexdigest(), row['sha256'])
            if kind == 'cat':
                row = next(r for r in packet['modules'][0]['resources'] if r['name'] == 'KPLAY1')
                self.assertEqual((row['offset'], row['size']), (2472280, 8604))
                self.assertEqual(row['sha256'], 'd23da056dca23591cbd8915f6d4cf05558e87ca8c42a9b305dfb7307bf7e75b0')
            if kind == 'common':
                row = next(r for r in packet['modules'][1]['resources'] if r['name'] == 'KISSKISS1')
                self.assertEqual(base64.b64decode(row['encoded'])[:4], b'RIFF')

    def test_original_module_identity_and_kind_are_required(self):
        for kind in ('../cat', '', 'cat/extra'):
            with self.assertRaisesRegex(AssetError, 'Unknown'):
                native_sound_resource_packet(self.assets, kind)
        pe = self.assets.pe(self.assets.resource_root / INVENTORY['cat'][0]['container'])
        with patch.object(pe, 'data', bytes([pe.data[0] ^ 1]) + pe.data[1:]):
            with self.assertRaisesRegex(AssetError, 'identity'):
                native_sound_resource_packet(self.assets, 'cat')

    def test_global_interaction_sound_list_has_complete_original_wave_closure(self):
        startup = native_startup_resource_packet(self.assets, 'cat-767cdc04a0d124a6')
        module, row = next((module, row) for module in startup['modules'] for row in module['resources']
                           if (row['type'], row['name']) == ('TXT', 'SOUNDS_GLOBAL'))
        self.assertEqual(module['container'], 'Petz 5 Rez.dll')
        data = base64.b64decode(row['encoded'])
        self.assertEqual((row['offset'], len(data)), (742248, 1767))
        self.assertEqual(sha256(data).hexdigest(), '23f7623f005f1f1b81400e7ef5885d298ec8e5de9c9b6421815931b91774788b')
        lines = data.decode('ascii').splitlines()
        self.assertEqual(lines[0], 'Sounds root path=Art\\Sprites\\Sounds')
        names = [PureWindowsPath(line.strip()).stem.upper() for line in lines[1:] if line.strip()]
        self.assertEqual(len(names), 86)
        packet = native_sound_resource_packet(self.assets, 'common')
        waves = {row['name']: row for row in packet['modules'][0]['resources']}
        self.assertFalse(set(names) - waves.keys())
        self.assertEqual(sum(waves[name]['size'] for name in names), 2125798)

    @unittest.skipUnless(os.environ.get('PETZ_GAME_DIR'), 'Set PETZ_GAME_DIR for original module-order evidence')
    def test_original_sound_modules_have_separate_ordered_shell_vector(self):
        pe = PeFile(Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe')
        self.assertEqual(sha256(pe.data).hexdigest(),
                         '908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab')

        def read(va, size):
            offset = pe.rva_offset(va - 0x400000, size)
            return pe.data[offset:offset + size]

        # Load order matters for duplicate WAV names. These are a distinct
        # three-entry path array, not the preceding general-resource paths.
        for site, displacement, address, path in (
            (0x479BC3, 0x20, 0x641824, b'\\Resource\\Petz 5 Snd.dll\0'),
            (0x479BCB, 0x24, 0x641808, b'\\Resource\\Dogz 5 Snd.dll\0'),
            (0x479BD3, 0x28, 0x6417EC, b'\\Resource\\Catz 5 Snd.dll\0'),
        ):
            self.assertEqual(read(site, 8), bytes([0xC7, 0x44, 0x24, displacement]) + struct.pack('<I', address))
            self.assertEqual(read(address, len(path)), path)
        for site, encoded in (
            (0x479D73, '8d6c2420c744241003000000'),  # First path; three iterations.
            (0x479D92, '85ff745d'),                  # Null handles are not appended.
            (0x479D96, '8b832c0500008b8b300500008db328050000'),
            (0x479DDE, '8b46048b0e408946048d4481fcc700000000008938'),
            (0x479DF7, '83c50448894424100f857affffff'),
        ):
            expected = bytes.fromhex(encoded)
            self.assertEqual(read(site, len(expected)), expected)
        for site, target in ((0x479D8B, 0x479470), (0x479DD9, 0x4EFA00)):
            self.assertEqual(read(site, 1), b'\xe8')
            self.assertEqual(site + 5 + struct.unpack('<i', read(site + 1, 4))[0], target)
