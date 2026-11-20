"""Pinned original legacy resources and explicitly derived native artwork."""
import base64
import copy
from hashlib import sha256
import json
from pathlib import Path
import unittest

from server.petz.assets import AssetError
from server.petz.import_assets import load_project_assets
from server.petz.native_fixed_resources import native_fixed_resource_packet
from server.petz.ui_assets import decode_ui_sprite


class NativeLegacyToyResourceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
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
