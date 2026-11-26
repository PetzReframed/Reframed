import base64
from hashlib import sha256
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from server.petz import native_case_resources as case_resources
from server.petz.assets import AssetError, AssetStore, bitmap
from server.petz.native_case_resources import native_case_resource_packet, validate_default_case_skin
from server.petz.ui_assets import decode_ui_sprite
from tests.petz.fixtures.resource_pe import resource_pe
from tests.petz.test_assets_bitmaps import dib
from tests.petz.test_assets_sprites import sequence, sprite
from tools.petz.assets.kinds import Entry
from tools.petz.assets.pe import read_pe, resource_section


class AuthoredCaseResourcesTests(unittest.TestCase):
    def test_case_packet_keeps_the_door_and_loose_skin_independent(self):
        door = sprite(sequence(b'DoorA', 8, [(3, 2, 1, bytes([2, 9, 0, 0x81, 0x82, 1, 14]))]))
        resources = (
            ('SPR', 'CASEDOOR', door),
            ('TXT', 'SOUNDS_CASE', b'Sounds root path=Art\\Sprites\\Sounds\r\ncase-open.wav\r\n'),
            ('TXT', 'SOUNDS_DOOR', b'Sounds root path=Art\\Sprites\\Sounds\r\ndoor-shut.wav\r\n'),
            ('TXT', 'UNLISTED', b'Unrelated text'),
        )
        template, _ = resource_pe({(10, 1): bytes(1536)})
        module = read_pe(template)
        section = module.sections[module.resource_section]
        entries = [Entry(kind, name, 1033, data=data, rva=section.rva + 512 + index * 256)
                   for index, (kind, name, data) in enumerate(resources)]
        image = template[:section.offset] + resource_section(
            entries, section, module.resource_rva, [], {entry: entry.data for entry in entries}
        )
        container = 'Petz 5 Rez.dll'
        inventory = {'container': container, 'size': len(image), 'sha256': sha256(image).hexdigest(),
                     'resources': [{'type': kind, 'name': name, 'language': '1033',
                                    'offset': section.offset + 512 + index * 256, 'size': len(data),
                                    'sha256': sha256(data).hexdigest()}
                                   for index, (kind, name, data) in enumerate(resources[:3])]}
        skin = bitmap(dib(bits=24))
        skin_digest = sha256(skin).hexdigest()

        with tempfile.TemporaryDirectory() as directory, patch.multiple(
            case_resources, INVENTORY=[inventory], DEFAULT_CASE_SKIN_SIZE=len(skin), DEFAULT_CASE_SKIN_SHA256=skin_digest,
        ):
            root = Path(directory)
            for name in ('Resource/Catz/Fixture.cat', 'Resource/Area/Fixture.env', 'Skinz/Default.bmp'):
                (root / name).parent.mkdir(parents=True)
            (root / 'Resource/Catz/Fixture.cat').touch()
            (root / 'Resource/Area/Fixture.env').touch()
            store = AssetStore(root)
            (store.resource_root / container).write_bytes(image)
            skin_path = root / 'Skinz/Default.bmp'
            skin_path.write_bytes(skin)
            packet = native_case_resource_packet(store)
            self.assertEqual(packet, {
                'version': 1, 'scope': 'case-startup-resources',
                'modules': [{**inventory, 'resources': [
                    {**pin, 'encoded': base64.b64encode(data).decode('ascii')}
                    for pin, (_, _, data) in zip(inventory['resources'], resources[:3], strict=True)
                ]}],
                'files': [{'path': 'Skinz/Default.bmp', 'size': len(skin), 'sha256': skin_digest,
                           'encoded': base64.b64encode(skin).decode('ascii')}],
            })
            exported_door = base64.b64decode(packet['modules'][0]['resources'][0]['encoded'], validate=True)
            self.assertEqual(decode_ui_sprite(exported_door)['DoorA'][0]['indices'], [9, 0, None, None, None, 14])

            with patch.object(AssetStore, 'pe', side_effect=AssertionError('Skin must be checked first')):
                for invalid in (skin[:-1], skin[:-1] + bytes([skin[-1] ^ 1])):
                    skin_path.write_bytes(invalid)
                    with self.subTest(size=len(invalid)), self.assertRaisesRegex(AssetError, 'skin identity mismatch'):
                        native_case_resource_packet(store)


class CaseResourcesTests(unittest.TestCase):
    def test_project_imported_original_bytes(self):
        from server.petz.import_assets import load_project_assets
        from tools.petz.assets.tree import GAME_ROOT

        if not (GAME_ROOT / 'index.json').is_file():
            self.skipTest('Imported project resources unavailable')
        assets=load_project_assets();packet=native_case_resource_packet(assets)
        self.assertEqual(set(packet),{'version','scope','modules','files'})
        self.assertEqual(len(packet['modules'][0]['resources']),3)
        self.assertEqual(sum(r['size'] for r in packet['modules'][0]['resources']),316727)
        row=packet['files'][0];self.assertEqual(row['size'],1440056)
        self.assertEqual(base64.b64decode(row['encoded']),(assets.root/'Skinz/Default.bmp').read_bytes())
        pe=assets.pe(assets.resource_root/packet['modules'][0]['container'])
        for r in packet['modules'][0]['resources']:
            self.assertEqual(base64.b64decode(r['encoded']),pe.data[r['offset']:r['offset']+r['size']])

    def test_changed_skin_rejected(self):
        with self.assertRaisesRegex(AssetError,'identity'):validate_default_case_skin(bytes(1440056))

if __name__=='__main__':unittest.main()
