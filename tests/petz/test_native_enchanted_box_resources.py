import base64
from hashlib import sha256
from io import BytesIO
from pathlib import Path
import struct
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
import wave

from server.petz import native_enchanted_box_resources as box_resources
from server.petz.native_enchanted_box_resources import native_enchanted_box_resource_packet, native_enchanted_box_file_sources
from server.petz.native_enchanted_box_inventory import INVENTORY, FILE_INVENTORY
from server.petz.assets import AssetError, AssetStore
from tests.petz.fixtures.resource_pe import resource_pe
from tests.petz.test_native_sound_resources import authored_wave
from tools.petz.assets.kinds import Entry
from tools.petz.assets.pe import read_pe, resource_section


class AuthoredEnchantedBoxResourcesTests(unittest.TestCase):
    def test_module_and_loose_jingle_keep_their_own_bytes(self):
        embedded_samples, loose_samples = (46, -120, 501), (-230, 77, 8)
        embedded, loose = authored_wave(embedded_samples), authored_wave(loose_samples)
        song_path = 'Songz/TYenchbx_jingle.wav'
        encore_path = 'Songz/Encore.wav'
        encore = authored_wave((350, -400))
        cue = b'Sounds root path=Art\\Sprites\\Sounds\r\nTYenchbx_jingle.wav\r\n'
        container = 'Toyz/Enchanted Box.toy'

        template, _ = resource_pe({(10, 1): bytes(1024)})
        module = read_pe(template)
        section = module.sections[module.resource_section]
        entries = [Entry('TXT', 'SOUNDS_EBOX_A1', 1033, data=cue, rva=section.rva + 512),
                   Entry('WAV', 'TYENCHBX_JINGLE', 1033, data=embedded, rva=section.rva + 768)]
        image = template[:section.offset] + resource_section(
            entries, section, module.resource_rva, [], {entry: entry.data for entry in entries}
        )
        module_pin = {'container': container, 'size': len(image), 'sha256': sha256(image).hexdigest(), 'resources': [
            {'type': entry.type, 'name': entry.name, 'language': '1033',
             'offset': section.offset + entry.rva - section.rva,
             'size': len(entry.data), 'sha256': sha256(entry.data).hexdigest()}
            for entry in entries
        ]}
        songs = [(encore_path, encore), (song_path, loose)]
        file_pins = [{'relativePath': name, 'size': len(data), 'sha256': sha256(data).hexdigest()}
                     for name, data in songs]

        with TemporaryDirectory() as directory, patch.multiple(box_resources, INVENTORY=[module_pin], FILE_INVENTORY=file_pins):
            root = Path(directory)
            for name, payload in [('Catz/Fixture.cat', b''), ('Area/Fixture.env', b''), (container, image),
                                  *songs, ('Songz/Unlisted.wav', embedded)]:
                path = root / 'Resource' / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(payload)
            assets = AssetStore(root)
            packet = native_enchanted_box_resource_packet(assets)
            self.assertEqual(packet, {'version': 1, 'scope': 'enchanted-box-resources', 'modules': [
                {**module_pin, 'resources': [
                    {**pin, 'encoded': base64.b64encode(body).decode('ascii')}
                    for pin, body in zip(module_pin['resources'], (cue, embedded), strict=True)
                ]}
            ]})
            file_rows = native_enchanted_box_file_sources(assets)
            self.assertEqual([(row['relativePath'], base64.b64decode(row['encoded'], validate=True)) for row in file_rows], songs)
            jingle_row = packet['modules'][0]['resources'][1]
            for row, expected in [(jingle_row, embedded_samples), (file_rows[1], loose_samples)]:
                with wave.open(BytesIO(base64.b64decode(row['encoded'], validate=True)), 'rb') as recording:
                    self.assertEqual((recording.getnchannels(), recording.getsampwidth(), recording.getframerate()), (1, 2, 8000))
                    self.assertEqual(recording.readframes(recording.getnframes()), struct.pack('<3h', *expected))

            jingle = assets.resource_root / song_path
            jingle.write_bytes(loose[:-1] + bytes([loose[-1] ^ 1]))
            with self.assertRaisesRegex(AssetError, 'music file identity mismatch'):
                native_enchanted_box_file_sources(assets)
            jingle.unlink()
            with self.assertRaisesRegex(AssetError, 'Missing Enchanted Box music file'):
                native_enchanted_box_file_sources(assets)


class EnchantedBoxResourcesTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        from server.petz.import_assets import load_project_assets
        from tools.petz.assets.tree import GAME_ROOT

        if not (GAME_ROOT / 'index.json').is_file():
            raise unittest.SkipTest('Imported project resources unavailable')
        cls.assets = load_project_assets()

    def test_exact_complete_original_data_closure(self):
        packet=native_enchanted_box_resource_packet(self.assets)
        self.assertEqual(set(packet),{'version','scope','modules'})
        module=packet['modules'][0]
        self.assertEqual(set(module),{'container','size','sha256','resources'})
        pe=self.assets.pe(self.assets.resource_root/module['container'])
        self.assertEqual(len(module['resources']),12)
        self.assertEqual(len(module['resources']),len(pe.resources))
        self.assertEqual(sum(r['size'] for r in module['resources']),4237046)
        for row,pin in zip(module['resources'],INVENTORY[0]['resources']):
            data=base64.b64decode(row['encoded'])
            self.assertEqual(data,pe.data[row['offset']:row['offset']+row['size']])
            self.assertEqual(sha256(data).hexdigest(),pin['sha256'])

    def test_loose_music_file_is_exact_and_changed_bytes_are_rejected(self):
        rows=native_enchanted_box_file_sources(self.assets)
        # Every *.wav in Resource\Songz (the Music Box's FindFiles list), in directory name order.
        installed=sorted((p.name for p in (self.assets.resource_root/'Songz').iterdir() if p.suffix.lower()=='.wav'),key=str.upper)
        self.assertEqual([r['relativePath'] for r in rows],['Songz/'+name for name in installed])
        self.assertEqual(len(rows),19)
        for row,pin in zip(rows,FILE_INVENTORY):
            data=base64.b64decode(row['encoded'])
            self.assertEqual(data,(self.assets.resource_root/row['relativePath']).read_bytes())
            self.assertEqual((len(data),sha256(data).hexdigest()),(pin['size'],pin['sha256']))
        jingle=next(r for r in rows if r['relativePath']=='Songz/TYenchbx_jingle.wav')
        self.assertEqual(len(base64.b64decode(jingle['encoded'])),414112)
        with patch.object(type(self.assets.resource_root),'read_bytes',return_value=b'changed'):
            with self.assertRaisesRegex(AssetError,'identity'):
                native_enchanted_box_file_sources(self.assets)

    def test_changed_module_identity_rejected(self):
        pe=self.assets.pe(self.assets.resource_root/INVENTORY[0]['container'])
        with patch.object(pe,'data',bytes([pe.data[0]^1])+pe.data[1:]):
            with self.assertRaisesRegex(AssetError,'identity'):native_enchanted_box_resource_packet(self.assets)

if __name__=='__main__':unittest.main()
