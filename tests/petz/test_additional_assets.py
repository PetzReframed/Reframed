import json
from pathlib import Path
import tempfile
import struct
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from server.petz.assets import AssetError
from server.petz.additional_assets import import_additional_assets, load_identity
from server.petz.import_assets import digest
from tests.petz.fixtures.resource_pe import resource_pe


class AdditionalAssetsTests(unittest.TestCase):
    """The checks server.petz.additional_assets makes on a generated asset directory, against the game's files as the tree
    makes them (tools/petz/assets/source.py; here a folder of fixture files in their place), before anything goes into the
    tree. Adding to the tree and building is tests/petz/test_assets_add.py's."""

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.base = Path(self.temp.name)
        self.root = self.base / 'assets'
        self.root.mkdir()
        (self.root / 'build.json').write_text('{}')
        self.source = self.base / 'game'
        self.existing = 'Resource/Toyz/Original.toy'
        target = self.source / self.existing
        target.parent.mkdir(parents=True)
        target.write_bytes(b'original')
        self.manifest = {'version': 2, 'files': {self.existing: {
            'size': 8, 'sha256': digest(b'original'), 'source': 'original'}},
            'commands': {'untouched': True}, 'textureCount': 285}
        self.manifest_path = self.source / 'manifest.json'
        self.manifest_path.write_text(json.dumps(self.manifest))
        self.original_manifest = self.manifest_path.read_bytes()
        self.plan_path = self.base / 'plan.json'
        patch('server.petz.additional_assets.load_identity', side_effect=self.identity).start()
        patch('tools.petz.assets.build.ensure_built').start()
        patch('tools.petz.assets.source.store', return_value=SimpleNamespace(root=self.source)).start()
        self.into_tree = patch('server.petz.additional_assets._import_into_tree', side_effect=self.added).start()
        self.addCleanup(patch.stopall)

    def identity(self, path, expected_sha256=None):
        name = path.stem
        if name in ('Older variant', 'Another variant', 'Third variant'):
            name = 'Original'
        return {'internalName': 'Sprite_' + name, 'displayName': name,
                'numericId': 1 if name in ('Original', 'Collision') else 2, 'category': 3}

    def added(self, prepared, root, tree):
        """What the tree and a build make of the rows: the game's files hold them and their manifest lists them."""
        manifest = json.loads(self.manifest_path.read_text())
        for key, target, payload, entry in prepared:
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(payload)
            manifest['files'][key] = entry
        self.manifest_path.write_text(json.dumps(manifest, sort_keys=True))
        return manifest

    def row(self, name='New', **extra):
        source = self.base / (name + '.toy')
        source.write_bytes(name.encode())
        return {'source': str(source), 'destination': 'Resource/Toyz/' + source.name,
                'sha256': digest(source.read_bytes()), 'provenance': 'reviewed download', **extra}

    def run_plan(self, *rows):
        self.plan_path.write_text(json.dumps({'version': 1, 'files': rows}))
        return import_additional_assets(self.plan_path, self.root)

    def assert_unchanged(self):
        self.assertEqual(self.manifest_path.read_bytes(), self.original_manifest)
        self.assertEqual((self.source / self.existing).read_bytes(), b'original')
        self.into_tree.assert_not_called()

    def test_a_reviewed_row_goes_to_the_tree_with_its_record(self):
        row = self.row()
        result = self.run_plan(row)
        (prepared, root, tree), _ = self.into_tree.call_args
        self.assertEqual(root, self.root.resolve())
        self.assertEqual([(key, payload) for key, _, payload, _ in prepared], [(row['destination'], b'New')])
        for key in ('commands', 'textureCount'):
            self.assertEqual(result[key], self.manifest[key])
        self.assertEqual(result['files'][self.existing], self.manifest['files'][self.existing])
        self.assertEqual(result['files'][row['destination']]['provenance'], row['provenance'])
        self.assertEqual(result['files'][row['destination']]['loadIdentity']['internalName'], 'Sprite_New')

    def test_only_a_directory_a_build_made_takes_downloads(self):
        (self.root / 'build.json').unlink()
        with self.assertRaisesRegex(AssetError, 'tools.petz.assets build'):
            self.run_plan(self.row())
        self.assert_unchanged()

    def test_hash_overwrite_traversal_and_duplicate_rejected_before_writes(self):
        for change in ({'sha256': '0' * 64}, {'destination': self.existing},
                       {'destination': 'Resource/Toyz/../../outside.toy'},
                       {'destination': 'Resource/Toyz/original.toy'},
                       {'destination': 'Resource/Dogz/new.dog'}):
            with self.subTest(change=change), self.assertRaises(AssetError):
                self.run_plan(self.row(**change))
            self.assert_unchanged()
        row = self.row()
        with self.assertRaisesRegex(AssetError, 'Duplicate additional asset bytes'):
            self.run_plan(row, {**row, 'destination': 'Resource/Toyz/Alias.toy'})
        self.assert_unchanged()
        self.assertFalse((self.source / row['destination']).exists())

    def test_internal_identity_and_unresolved_numeric_collision_rejected(self):
        with self.assertRaisesRegex(AssetError, 'internal asset identity'):
            self.run_plan(self.row('Original', destination='Resource/Toyz/Alias.toy'))
        with self.assertRaisesRegex(AssetError, 'requires effective_id'):
            self.run_plan(self.row('Collision'))
        self.assert_unchanged()

    def test_explicit_collision_mapping_retains_bytes_without_runtime_claim(self):
        row = self.row('Collision', effective_id='downloaded:collision')
        result = self.run_plan(row)
        entry = result['files'][row['destination']]
        self.assertEqual(entry['loadIdentity']['numericId'], 1)
        self.assertEqual(entry['compatibility'], {'effectiveId': 'downloaded:collision',
                         'originalNumericId': 1, 'runtimeSupported': False, 'numericConflicts': [{'numericId': 1, 'conflictsWith': self.existing}]})
        self.assertEqual((self.source / row['destination']).read_bytes(), b'Collision')

    def variant(self, **extra):
        return self.row('Original', destination='Resource/Toyz/Older variant.toy',
                        effective_id='legacy:original',
                        internal_identity_conflicts=[{'internalName': 'Sprite_Original',
                            'conflictsWith': self.existing, 'sha256': digest(b'original')}],
                        variant_reason='Earlier artwork and update interval differ.', **extra)

    def test_reviewed_internal_variant_preserves_both_sources_and_identity(self):
        row = self.variant()
        result = self.run_plan(row)
        entry = result['files'][row['destination']]
        self.assertEqual(entry['loadIdentity']['internalName'], 'Sprite_Original')
        self.assertEqual(entry['compatibility']['internalConflicts'], row['internal_identity_conflicts'])
        self.assertEqual(entry['compatibility']['variantReason'], row['variant_reason'])
        self.assertEqual(entry['compatibility']['effectiveId'], 'legacy:original')
        self.assertFalse(entry['compatibility']['runtimeSupported'])
        self.assertEqual((self.source / self.existing).read_bytes(), b'original')
        self.assertEqual((self.source / row['destination']).read_bytes(), b'Original')
        self.assertEqual(result['files'][self.existing], self.manifest['files'][self.existing])

    def test_internal_variant_needs_exact_review_and_separate_identity(self):
        for change in ({'internal_identity_conflicts': []},
                       {'internal_identity_conflicts': [{'internalName': 'Sprite_Original',
                           'conflictsWith': self.existing, 'sha256': '0' * 64}]},
                       {'internal_identity_conflicts': [{'internalName': 'Sprite_Original',
                           'conflictsWith': 'Resource/Toyz/Other.toy', 'sha256': digest(b'original')}]},
                       {'variant_reason': ''}, {'effective_id': None}):
            with self.subTest(change=change), self.assertRaises(AssetError):
                self.run_plan({**self.variant(), **change})
            self.assert_unchanged()
            self.assertFalse((self.source / 'Resource/Toyz/Older variant.toy').exists())

    def test_variant_review_cannot_import_identical_bytes(self):
        row = self.variant()
        Path(row['source']).write_bytes(b'original')
        row['sha256'] = digest(b'original')
        with self.assertRaisesRegex(AssetError, 'Duplicate additional asset bytes'):
            self.run_plan(row)
        self.assert_unchanged()

    def test_reviews_include_every_existing_variant_and_earlier_plan_row(self):
        first = self.variant()
        second = {**first, 'destination': 'Resource/Toyz/Another variant.toy',
                  'effective_id': 'legacy:another', 'sha256': digest(b'Another')}
        second_source = self.base / 'another' / 'Original.toy'
        second_source.parent.mkdir()
        second_source.write_bytes(b'Another')
        second['source'] = str(second_source)
        with self.assertRaisesRegex(AssetError, 'exact reviewed conflicts'):
            self.run_plan(first, second)
        self.assert_unchanged()
        second['internal_identity_conflicts'] = [*first['internal_identity_conflicts'],
            {'internalName': 'Sprite_Original', 'conflictsWith': first['destination'],
             'sha256': first['sha256']}]
        result = self.run_plan(first, second)
        self.assertEqual(result['files'][second['destination']]['compatibility']['internalConflicts'],
                         second['internal_identity_conflicts'])
        third = {**second, 'destination': 'Resource/Toyz/Third variant.toy',
                 'effective_id': 'legacy:third', 'sha256': digest(b'Third')}
        second_source.write_bytes(b'Third')
        with self.assertRaisesRegex(AssetError, 'exact reviewed conflicts'):
            self.run_plan(third)
        third['internal_identity_conflicts'] = [*second['internal_identity_conflicts'],
            {'internalName': 'Sprite_Original', 'conflictsWith': second['destination'],
             'sha256': second['sha256']}]
        # The manifest lists its files in sorted order; reviews follow that same order.
        third['internal_identity_conflicts'].sort(key=lambda conflict: conflict['conflictsWith'])
        result = self.run_plan(third)
        self.assertFalse(result['files'][third['destination']]['compatibility']['runtimeSupported'])

    def test_external_clothing_texture_destination(self):
        row = self.row(destination='Resource/Downloaded_Textures/custom.bmp')
        with patch('server.petz.additional_assets.indexed_bitmap') as decode:
            result = self.run_plan(row)
        decode.assert_called_once_with(b'New')
        self.assertIn(row['destination'], result['files'])


class LoadIdentityTests(unittest.TestCase):
    def test_reads_all_load_records_and_checks_declared_count(self):
        records = [struct.pack('<32s32sII', b'Sprite_Box', b'Box', 10001, 3),
                   struct.pack('<32s32sII', b'Sprite_Contents', b'Contents', 10002, 3)]
        payload = struct.pack('<I', 2) + b''.join(records)
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'Fixture.toy'
            image, _ = resource_pe({(10, 1003): payload, (10, 7): b'other data'})
            path.write_bytes(image)
            identity = load_identity(path, digest(image))
            self.assertEqual([r['numericId'] for r in identity['records']], [10001, 10002])
            self.assertEqual(identity['internalName'], 'Sprite_Box')
            with self.assertRaisesRegex(AssetError, 'source changed'):
                load_identity(path, '0' * 64)
            invalid, _ = resource_pe({(10, 1003): struct.pack('<I', 3) + payload[4:]})
            path.write_bytes(invalid)
            with self.assertRaisesRegex(AssetError, 'record count'):
                load_identity(path)


if __name__ == '__main__':
    unittest.main()
