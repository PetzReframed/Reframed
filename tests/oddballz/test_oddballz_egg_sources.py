"""Tiny in-memory exporter inputs; no original assets, codec or file output."""
from hashlib import sha256
import json
import unittest

from tests.oddballz import test_oddballz_food_bundle as food_fixture
from tools.oddballz.assets.tree import TreeError


class EggSourceTests(unittest.TestCase):
    def fixture(self, origin='retail'):
        helper = food_fixture.FoodBundleTests()
        fixture = helper.fixture()
        tree, _, contents, _, modules = fixture
        index = json.loads(contents[tree / 'index.json'])
        index['creatures'][0]['origin'] = origin
        index['modules'] = [{'tree': 'eggs/WA/odd', 'install': 'EGGZ/MixedFolder/OtherName.ODD'}]
        contents[tree / 'index.json'] = json.dumps(index).encode()
        return helper, fixture, index

    def test_source_module_comes_from_exact_index_join_for_retail_and_download(self):
        for origin, collection in [('retail', 'eggs'), ('download', 'downloads')]:
            with self.subTest(origin=origin):
                helper, fixture, _ = self.fixture(origin)
                row = helper.export(fixture)[collection][0]
                self.assertEqual(row['sourceModule'], 'EGGZ/MixedFolder/OtherName.ODD')
                self.assertEqual((row['code'], row['name'], row['tray'], row['slot']), ('WA', 'Walret', 1, 1))

    def test_missing_ambiguous_or_unsafe_original_module_identity_is_not_guessed(self):
        for mutate in [lambda rows: rows.clear(), lambda rows: rows.append(dict(rows[0])),
                       lambda rows: rows[0].update(install='../OtherName.ODD'),
                       lambda rows: rows[0].update(install='EGGZ\\OtherName.ODD')]:
            helper, fixture, index = self.fixture()
            mutate(index['modules'])
            fixture[2][fixture[0] / 'index.json'] = json.dumps(index).encode()
            with self.assertRaisesRegex(TreeError, 'module|identity|path'):
                helper.export(fixture)

    def linked_fixture(self):
        helper, fixture, _ = self.fixture()
        tree, _, contents, _, modules = fixture
        folder = 'eggs/WA/odd'
        primary = contents[tree / folder / 'lnz/WA.lnz'] + b'[Little one]\nKiD.lNz\n\n'
        secondary = b'[Default Linez File]\n\\ptzfiles\\odd\\master.lnz\n\n[Texture List]\n\\art\\textures\\ANT4.bmp 1\n\n'
        for name, data in [('WA', primary), ('KID', secondary)]:
            row = dict(file=f'lnz/{name}.lnz', type='LNZ', name=name, size=len(data),
                       padded=(len(data)+511)//512*512, sha256=sha256(data).hexdigest())
            modules[folder] = [r for r in modules[folder] if r['file'] != row['file']] + [row]
            contents[tree / folder / row['file']] = data
        contents[tree / folder / 'module.json'] = json.dumps({'entries': modules[folder]}).encode()
        return helper, fixture, secondary

    def test_little_one_exports_the_named_resource_with_exact_token_padding_source_and_texture_union(self):
        helper, fixture, raw = self.linked_fixture()
        manifest = helper.export(fixture)
        entry = manifest['hatchable'][0]
        self.assertEqual(entry['littleOne'], {'name': 'KiD.lNz', 'file': 'creatures/WA/little_one'})
        self.assertEqual(entry['textures'], ['HAIR10', 'ANT4'])
        record = manifest['files']['creatures/WA/little_one']
        self.assertEqual(record['source'], {'module': 'eggs/WA/odd', 'type': 'LNZ', 'name': 'KID', 'path': 'lnz/KID.lnz'})
        self.assertEqual(record['resource'], {'size': len(raw), 'sha256': sha256(raw).hexdigest()})
        self.assertEqual(fixture[3][fixture[1] / record['file']], raw + bytes((-len(raw)) % 512))
        self.assertEqual(manifest['files']['creatures/WA/lnz']['source'],
                         {'module': 'eggs/WA/odd', 'type': 'LNZ', 'name': 'WA', 'path': 'lnz/WA.lnz'})

    def test_missing_or_misidentified_little_one_resource_is_not_replaced_by_primary(self):
        for damage in ['missing', 'type', 'name']:
            helper, fixture, _ = self.linked_fixture()
            tree, _, contents, _, modules = fixture
            rows = modules['eggs/WA/odd']
            target = next(row for row in rows if row['name'] == 'KID')
            if damage == 'missing':
                rows.remove(target)
            else:
                target[damage] = 'OTHER'
            contents[tree / 'eggs/WA/odd/module.json'] = json.dumps({'entries': rows}).encode()
            with self.assertRaisesRegex(TreeError, 'Little|little|KID|KiD|LNZ'):
                helper.export(fixture)
