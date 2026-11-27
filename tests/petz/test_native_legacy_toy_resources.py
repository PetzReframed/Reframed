"""Pinned original legacy resources and explicitly derived native artwork."""
import base64
import copy
from hashlib import sha256
import json
from pathlib import Path
import struct
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from server.petz.assets import AssetError, AssetStore
from server.petz.import_assets import load_project_assets
from server.petz.native_fixed_resources import native_fixed_resource_packet
from server.petz.ui_assets import decode_ui_sprite
from tests.petz.fixtures.resource_pe import resource_pe
from tests.petz.test_assets_sprites import sequence, sprite
from tests.petz.test_legacy_filmstrip_conversion import film
from tools.petz.assets.kinds import Entry
from tools.petz.assets.pe import read_pe, resource_section


class AuthoredLegacyToyResourceTests(unittest.TestCase):
    def setUp(self):
        header, pixels = film([('DropA', 7)])
        name = b'DropA'
        # One opaque top row and a transparent center pixel in the bottom row.
        runs = bytes([3, 3, 4, 5, 1, 1, 0x81, 1, 2])
        group = bytearray(sequence(name, 8, [(3, 2, 1, runs)]))
        struct.pack_into('<hh', group, 2 + len(name) + 8, -2, 3)
        self.expected_bytes = [sprite(bytes(group)), header, pixels]

        template, _ = resource_pe({(10, 1): bytes(1536)})
        module = read_pe(template)
        section = module.sections[module.resource_section]
        entries = [
            Entry('FLH', 'DROP_X1', 2057, data=header, rva=section.rva + 512),
            Entry('FLM', 'DROP_X1', 1033, data=bytes(range(8)), rva=section.rva + 640),
            Entry('FLM', 'DROP_X1', 2057, data=pixels, rva=section.rva + 768),
        ]
        self.image = template[:section.offset] + resource_section(
            entries, section, module.resource_rva, [], {entry: entry.data for entry in entries}
        )
        retained = [
            {'type': entry.type, 'name': entry.name, 'language': str(entry.language),
             'offset': section.offset + entry.rva - section.rva,
             'size': len(entry.data), 'sha256': sha256(entry.data).hexdigest()}
            for entry in (entries[0], entries[2])
        ]
        derived = {**retained[0], 'type': 'SPR', 'size': len(self.expected_bytes[0]),
                   'sha256': sha256(self.expected_bytes[0]).hexdigest(), 'conversion': 'flh101-flm-to-spr-v1'}
        container = 'Toyz/Fixture.toy'
        # Validate the conversion's source references before exporting the retained rows.
        self.inventory = [{'container': container, 'size': len(self.image), 'sha256': sha256(self.image).hexdigest(),
                           'resources': [derived, *retained]}]
        root = Path(self.enterContext(TemporaryDirectory()))
        for name in ('Catz/Fixture.cat', 'Area/Fixture.env', container):
            path = root / 'Resource' / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(self.image if name == container else b'')
        self.assets = AssetStore(root)
        self.path = (root / 'Resource' / container).resolve()

    def packet(self, inventory=None, **limits):
        return native_fixed_resource_packet(self.assets, self.inventory if inventory is None else inventory,
                                            'legacy-toy-fixture', 'Legacy toy fixture', **limits)

    def test_packet_keeps_original_pair_and_exports_exact_sprite(self):
        resources = [{**row, 'encoded': base64.b64encode(data).decode('ascii')}
                     for row, data in zip(self.inventory[0]['resources'], self.expected_bytes, strict=True)]
        pe = self.assets.pe(self.path)
        with patch.object(pe, 'resources', iter(pe.resources)):
            packet = self.packet()
        self.assertEqual(packet, {'version': 1, 'scope': 'legacy-toy-fixture',
                                  'modules': [{**self.inventory[0], 'resources': resources}]})
        browser_fixture = Path(__file__).parent / 'fixtures' / 'authored-legacy-drop-packet.json'
        self.assertEqual(packet, json.loads(browser_fixture.read_text(encoding='utf-8')))
        result = base64.b64decode(packet['modules'][0]['resources'][0]['encoded'], validate=True)
        self.assertEqual(decode_ui_sprite(result), {'DropA': [
            {'left': -2, 'top': 3, 'width': 3, 'height': 2, 'indices': [3, 4, 5, 1, None, 2]},
        ]})
        self.assertEqual(self.path.read_bytes(), self.image)

    def test_packet_checks_conversion_source_language_and_provenance(self):
        pe = self.assets.pe(self.path)
        source = next(row for row in pe.resources if row.kind == 'FLH')
        with patch.object(pe, 'resources', [*pe.resources, source]):
            with self.assertRaisesRegex(AssetError, 'conversion requires retained FLH/FLM inventory'):
                self.packet()
        cases = (
            ('FLM', 'language', '1033', 'conversion requires retained FLH/FLM inventory'),
            ('FLM', 'sha256', '0' * 64, 'conversion source metadata mismatch'),
            ('SPR', 'offset', self.inventory[0]['resources'][2]['offset'], 'converted offset must identify its source FLH'),
            ('SPR', 'sha256', '0' * 64, 'resource metadata mismatch'),
        )
        for kind, field, value, reason in cases:
            with self.subTest(kind=kind, field=field), self.assertRaisesRegex(AssetError, reason):
                inventory = copy.deepcopy(self.inventory)
                row = next(row for row in inventory[0]['resources'] if row['type'] == kind)
                row[field] = value
                self.packet(inventory)

    def test_packet_includes_converted_bytes_in_resource_budgets(self):
        largest = len(self.expected_bytes[0])
        total = sum(map(len, self.expected_bytes))
        packet = self.packet(max_resource_bytes=largest, max_total_bytes=total, max_resources=3)
        self.assertEqual(sum(row['size'] for row in packet['modules'][0]['resources']), total)
        with self.assertRaisesRegex(AssetError, 'converted resource exceeds budget'):
            self.packet(max_resource_bytes=largest - 1)
        with self.assertRaisesRegex(AssetError, 'packet exceeds budget'):
            self.packet(max_total_bytes=total - 1)
        with self.assertRaisesRegex(AssetError, 'packet exceeds budget'):
            self.packet(max_resources=2)


class NativeLegacyToyResourceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        from tools.petz.assets.tree import GAME_ROOT

        if not (GAME_ROOT / 'index.json').is_file():
            raise unittest.SkipTest('Imported Petz resource tree required')
        cls.root = Path(__file__).resolve().parents[2]
        cls.inventory = json.loads((cls.root / 'tests/petz/fixtures/legacy-menorah-candidate/inventory.json').read_text())
        cls.assets = load_project_assets()

    def packet(self, inventory=None, **limits):
        return native_fixed_resource_packet(self.assets, self.inventory if inventory is None else inventory,
                                            'legacy-toy-candidate', 'Legacy toys', **limits)

    def test_original_container_and_metadata_survive_converted_spr_transport(self):
        pe = self.assets.pe(self.assets.resource_root / 'Toyz/Menorah.toy')
        before = sha256(pe.data).hexdigest()
        packet = self.packet()
        module, = packet['modules']
        self.assertEqual(module['sha256'], before)
        self.assertEqual(len(module['resources']), 11)
        frames = converted = originals = 0
        for row in module['resources']:
            data = base64.b64decode(row['encoded'])
            self.assertEqual(sha256(data).hexdigest(), row['sha256'])
            self.assertEqual(len(data), row['size'])
            if 'conversion' in row:
                converted += 1
                frames += sum(len(group) for group in decode_ui_sprite(data).values())
                source = next(r for r in pe.resources if r.kind == 'FLH' and r.name == row['name'])
                self.assertEqual(row['offset'], source.offset)
            else:
                originals += 1
                self.assertEqual(data, pe.data[row['offset']:row['offset'] + row['size']])
        self.assertEqual((originals, converted, frames), (9, 2, 31))
        self.assertEqual(sha256(pe.data).hexdigest(), before)

    def test_conversion_requires_exact_retained_sources_and_derived_hash(self):
        for change in ('missing-flm', 'source-hash', 'derived-hash', 'offset', 'algorithm'):
            with self.subTest(change=change):
                inventory = copy.deepcopy(self.inventory)
                rows = inventory[0]['resources']
                converted = next(r for r in rows if 'conversion' in r)
                source = next(r for r in rows if r['type'] == 'FLM' and r['name'] == converted['name'])
                if change == 'missing-flm': rows.remove(source)
                elif change == 'source-hash': source['sha256'] = '0' * 64
                elif change == 'derived-hash': converted['sha256'] = '0' * 64
                elif change == 'offset': converted['offset'] += 1
                elif change == 'algorithm': converted['conversion'] = 'unknown'
                with self.assertRaises(AssetError): self.packet(inventory)

    def test_conversion_obeys_individual_and_total_transport_budgets(self):
        with self.assertRaises(AssetError): self.packet(max_resource_bytes=100)
        with self.assertRaises(AssetError): self.packet(max_total_bytes=302919)
        with self.assertRaises(AssetError): self.packet(max_resources=10)
        self.assertEqual(sum(r['size'] for r in self.packet(max_total_bytes=302920)['modules'][0]['resources']), 302920)


if __name__ == '__main__':
    unittest.main()
