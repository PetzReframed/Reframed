"""The Oddballz bundle (tools/oddballz/assets/bundle.py): what the Oddballz page loads, written from resources/oddballz/.

Original-resource checks need the asset tree; synthetic input checks do not.
What the page makes of the bundle is checked in tests/oddballz/oddballz-playpen.test.mjs.
"""
from hashlib import sha256
from contextlib import ExitStack
import json
import math
from pathlib import Path, PureWindowsPath
import shutil
import struct
import tempfile
import unittest
from unittest.mock import patch

from tools.oddballz.assets.bundle import BUNDLE_ROOT, FORMAT, PHOTO_PICTURES, PHOTO_TREE, bundle, format_packages, sound_packages
from tools.oddballz.assets.tree import BUILD_ROOT, TREE_ROOT, TreeError
from tools.petz.bundle_jxl import rebuilt

HAS_TREE = (TREE_ROOT / 'index.json').is_file()

@unittest.skipUnless(HAS_TREE, 'needs the committed Oddballz resource tree')
class HonkerSourceTests(unittest.TestCase):
    def test_startup_walkthrough_exports_four_dialogs_and_five_program_bitmap_recipes(self):
        from tools.oddballz.assets.bundle import _startup_resources
        program = json.loads((TREE_ROOT / 'program/module.json').read_text(encoding='utf-8'))['entries']
        files, pictures = {}, {}
        def put(key, payload, **metadata):
            files[key] = (payload, metadata['source'])
        def picture(key, path, recipe, *, source):
            self.assertTrue(path.is_file())
            self.assertEqual(recipe['size'], source['size'] + 14)
            pictures[key] = source['name']
        _startup_resources(TREE_ROOT, program, put, picture)
        self.assertEqual(sorted(source['name'] for _, source in files.values()), [63, 2001, 2002, 2003, 2004, 2005])
        self.assertEqual(sorted(pictures.values()), [2000, 2100, 2200, 2300, 2301])
        with self.assertRaisesRegex(TreeError, 'bitmap 2301'):
            _startup_resources(TREE_ROOT, [row for row in program if row['name'] != 2301], put, picture)

    def test_order_dialog_preserves_verified_retail_template_and_omits_absent_module(self):
        from tests.oddballz.test_oddballz_food_bundle import FoodBundleTests
        helper = FoodBundleTests()
        fixture = helper.fixture(transforms=True)
        tree, out, contents, written, _ = fixture
        key, folder = 'startup/retail/order', Path('startup/retail')
        path = folder / 'dialogs/2005 How To Order.json'
        self.assertNotIn(key, helper.export(fixture, include_food=True)['files'])
        for file in [folder / 'module.json', path]:
            contents[tree / file] = (TREE_ROOT / file).read_bytes()
        self.assertNotIn(key, helper.export(fixture)['files'])
        row = helper.export(fixture, include_food=True)['files'][key]
        self.assertEqual(written[out / row['file']], contents[tree / path])
        self.assertEqual((row['source']['type'], row['source']['name'], row['source']['size']), (5, 2005, 602))
        contents[tree / path] = contents[tree / path].replace(b'How To Order', b'New Heading')
        with self.assertRaisesRegex(TreeError, 'differs from the original'):
            helper.export(fixture, include_food=True)

    def add_odx(self, fixture, stock, index, egg):
        # A complete egg is two modules: the ODD (with its standard rows, SDB) and the ODX (with its retail rows, RDB).
        # Without the ODX the bundle marks the egg Demo Egg Only.
        tree, _, contents, _, _ = fixture
        folder = egg['egg'] + '/odx'
        index['modules'].append(next(row for row in stock['modules'] if row['tree'] == folder))
        contents[tree / folder / 'module.json'] = (TREE_ROOT / folder / 'module.json').read_bytes()
        path = f"text/{egg['code']}.rdb"
        contents[tree / folder / path] = (TREE_ROOT / folder / path).read_bytes()

    def grinnz_fixture(self):
        from tests.oddballz.test_oddballz_food_bundle import FoodBundleTests
        helper = FoodBundleTests()
        fixture = helper.fixture(transforms=True)
        tree, _, contents, _, modules = fixture
        stock = json.loads((TREE_ROOT / 'index.json').read_text(encoding='utf-8'))
        egg = next(row for row in stock['creatures'] if row['code'] == 'GZ')
        folder = egg['egg'] + '/odd'
        index = json.loads(contents[tree / 'index.json'])
        index['creatures'].append(egg)
        index['modules'].append(next(row for row in stock['modules'] if row['tree'] == folder))
        contents[tree / folder / 'module.json'] = (TREE_ROOT / folder / 'module.json').read_bytes()
        for path in ('filmstrips/GZ.json', 'filmstrips/GZ.jxl', 'text/GZ.stb', 'text/GZ_SND.txt',
                     'text/GZ.tag', 'text/GZ.inf', 'text/GZ.def', 'text/GZ.sdb', 'lnz/GZ.lnz', 'lnz/GZ_SMALL.lnz', 'scripts/GZ.json',
                     'lnz/FROG.lnz', 'lnz/PIG.lnz', 'lnz/KANGAROO.lnz',
                     'sounds/GZ_EGOT1.wav', 'sounds/GZ_EGOT2.wav', *(f'sounds/GZ_SING{n}.wav' for n in range(1, 8)),
                     'sounds/GZ_SWAL2.wav', *(f'sounds/GZ_EATG{n}.wav' for n in (1, 2, 3)),
                     'sounds/GZ_ROAR1.wav', 'sounds/GZ_ROAR2.wav', 'sounds/GZ_EGGG1.wav', 'sounds/GZ_EGGG2.wav', *(f'sounds/GZ_LAFF{n}.wav' for n in (1, 2, 3, 4, 6))):
            contents[tree / folder / path] = (TREE_ROOT / folder / path).read_bytes()
        for row in stock['files']:
            if row.get('tree') in ('textures/SUEDE10.jxl', 'textures/PURP.jxl'):
                index['files'] = [entry for entry in index['files'] if entry.get('tree') != row['tree']]
                index['files'].append(row)
                contents[tree / row['tree']] = (TREE_ROOT / row['tree']).read_bytes()
        base = json.loads((TREE_ROOT/'common/base/module.json').read_text())['entries']
        for row in base:
            if row.get('file') in ('bitmaps/SUEDE10.jxl', 'bitmaps/ANT4.jxl', 'bitmaps/HAIR10.jxl'):
                modules['common/base'] = [entry for entry in modules['common/base'] if entry.get('file') != row['file']]
                modules['common/base'].append(row)
                path = Path('common/base') / row['file']
                contents[tree/path] = (TREE_ROOT/path).read_bytes()
        contents[tree/'common/base/module.json'] = json.dumps({'entries':modules['common/base']}).encode()
        self.add_odx(fixture, stock, index, egg)
        contents[tree/'index.json'] = json.dumps(index).encode()
        return helper, fixture

    def test_modern_export_preserves_grinnz_silent_slot_but_rejects_corrupt_declared_wave(self):
        helper, fixture = self.grinnz_fixture()
        tree, _, contents, _, _ = fixture
        files = helper.export(fixture, include_food=True)['files']
        self.assertNotIn('cat-waves/GZ/GZ_LAFF5', files)
        key = 'sounds/GZ_LAFF6.wav'
        self.assertEqual(files['cat-waves/GZ/GZ_LAFF6']['source']['path'], key)
        contents[tree / 'eggs/GRINNZ/odd' / key] += b'x'
        with self.assertRaisesRegex(TreeError, 'GZ_LAFF6.wav is not the file its record names'):
            helper.export(fixture, include_food=True)

    def add_stock_shared_animations(self, fixture):
        tree, _, contents, _, modules = fixture
        # Feed the stock animation records into the normal two-library packer.
        # Other creatures/food in this isolated fixture remain synthetic.
        for folder in ('common/base','common/retail'):
            for row in json.loads((TREE_ROOT/folder/'module.json').read_text())['entries']:
                path = row.get('file','')
                if path=='animations/ODD.bhd' or (path.startswith('animations/ODD') and path.endswith('.bdt')):
                    modules[folder].append(row)
                    contents[tree/folder/path] = (TREE_ROOT/folder/path).read_bytes()
            contents[tree/folder/'module.json'] = json.dumps({'entries':modules[folder]}).encode()

    def test_grinnz_registers_original_tag_models_scripts_transforms_and_present_voices(self):
        helper, fixture = self.grinnz_fixture()
        tree, out, contents, written, modules = fixture
        self.add_stock_shared_animations(fixture)
        # The legacy bundle (no food) keeps the retail crate; the playpen that is served holds every egg of the tree,
        # with no choice of eggs and no catalog of eggs to install.
        legacy = helper.export(fixture)
        self.assertEqual(([e['code'] for e in legacy['eggs']], [e['code'] for e in legacy['hatchable']]), (['WA'], ['WA']))
        self.assertNotIn('creatures/GZ/lnz', legacy['files'])
        self.assertIn('eggs/GZ.flh', legacy['files'])
        # The command writes the start's items in packets (bundle.py _pack): the same rows, an egg's in its packet;
        # the items' own bytes are read below from the export without packets.
        packed = helper.export(fixture, cli_args=['--include-food'])
        installed = helper.export(fixture, include_food=True)
        self.assertEqual({key: value for key, value in packed.items() if key not in ('files', 'packets')},
                         {key: value for key, value in installed.items() if key != 'files'})
        self.assertEqual((set(packed['files']), set(packed['packets'])), (set(installed['files']), {'eggs/WA', 'eggs/GZ', 'start'}))
        self.assertNotIn('downloads', legacy)
        self.assertNotIn('downloads', installed)
        self.assertEqual([e['code'] for e in installed['eggs']], ['WA', 'GZ'])
        self.assertEqual((installed['eggs'][-1]['tray'], installed['eggs'][-1]['slot']), (2,1))
        self.assertEqual(installed['hatchable'][-1], {'code':'GZ','name':'Grinnz','textures':['SUEDE10','PURP'],
            'littleOne':{'name':'gz_small.lnz','file':'creatures/GZ/little_one'}, 'brainTables': {'SDB': 'brain/eggs/GZ/sdb', 'RDB': 'brain/eggs/GZ/rdb'}})
        files = installed['files']
        self.assertEqual(files['creature/header'], legacy['files']['creature/header'])
        self.assertEqual(files['creature/animations'], legacy['files']['creature/animations'])
        self.assertEqual(len(files['creature/animations']['parts']),340)
        from tools.petz.assets.kinds import scripts as script_kind
        for key, path in [('creatures/GZ/lnz','lnz/GZ.lnz'),('creatures/GZ/little_one','lnz/GZ_SMALL.lnz'),
                          ('creatures/GZ/scripts','scripts/GZ.json'),('cat-sounds/GZ','text/GZ_SND.txt'),('egg-info/entries/GZ/tag','text/GZ.tag'),
                          *((f'transforms/GZ/odd/{stem}',f'lnz/{stem}.lnz') for stem in ('FROG','PIG','KANGAROO')),
                          *((f'cat-waves/GZ/{stem}',f'sounds/{stem}.wav') for stem in
                            ('GZ_EGOT1','GZ_EGOT2','GZ_EATG1','GZ_EATG2','GZ_EATG3','GZ_SWAL2',
                             *(f'GZ_SING{n}' for n in range(1,8))))]:
            raw = (TREE_ROOT/'eggs/GRINNZ/odd'/path).read_bytes()
            if path.endswith('.json'):
                raw = script_kind.encode_scp(json.loads(raw))
            entry = files[key]
            self.assertEqual(entry['resource'], {'size':len(raw),'sha256':sha256(raw).hexdigest()})
            self.assertEqual(written[out/entry['file']][:len(raw)],raw)
            self.assertEqual((packed['files'][key]['resource'], packed['files'][key].get('packet')),
                             (entry['resource'], None if key.startswith('egg-info/') else 'eggs/GZ'), key)
        loose ={entry.get('tree'): entry for entry in json.loads((TREE_ROOT / 'index.json').read_text())['files']}
        base = {entry.get('file'): entry for entry in json.loads((TREE_ROOT / 'common/base/module.json').read_text())['entries']}
        for stem in ('SUEDE10', 'PURP'):
            row = loose[f'textures/{stem}.jxl']
            self.assertEqual(files[f'textures/{stem}.bmp']['picture'], {key: row[key] for key in ('size','sha256')})
        for stem in ('ANT4', 'SUEDE10', 'HAIR10'):
            row = base[f'bitmaps/{stem}.jxl']
            output = files[f'transforms/textures/base/{stem}']
            self.assertEqual(output['source']['module'], 'common/base')
            self.assertEqual(output['picture'], {key: row[key] for key in ('size','sha256')})
        for missing in ('GZ_LAFF5','GZ_SING8','GZ_IDL21'):
            self.assertNotIn('cat-waves/GZ/'+missing,files)

    def downloadable_fixture(self, codes):
        helper, fixture = self.grinnz_fixture()
        tree, _, contents, _, modules = fixture
        stock = json.loads((TREE_ROOT / 'index.json').read_text())
        index = json.loads(contents[tree / 'index.json'])
        for egg in (row for row in stock['creatures'] if row['code'] in codes):
            folder = egg['egg'] + '/odd'
            index['creatures'].append(egg)
            index['modules'].append(next(row for row in stock['modules'] if row['tree'] == folder))
            self.add_odx(fixture, stock, index, egg)
            contents[tree / folder / 'module.json'] = (TREE_ROOT / folder / 'module.json').read_bytes()
            for entry in json.loads(contents[tree / folder / 'module.json'])['entries']:
                path = entry.get('file', '')
                if path.startswith(('lnz/', 'scripts/', 'filmstrips/', 'text/', 'bitmaps/', 'animations/')) or (
                        path.startswith('sounds/') and any(stem in path for stem in ('EGGG', 'EGOT', 'LAFF', 'SING', 'SNG', 'IDL21', 'ROAR', 'EATG', 'EATS', 'SWAL'))):
                    contents[tree / folder / path] = (TREE_ROOT / folder / path).read_bytes()
        for scope, stem in (('base', 'BLUPURP'), ('retail', 'SNAKE1'), ('base', 'ELFANT10'), ('base', 'PLUSH')):
            folder = 'common/' + scope
            path = f'bitmaps/{stem}.jxl'
            record = next(row for row in json.loads((TREE_ROOT / folder / 'module.json').read_text())['entries'] if row.get('file') == path)
            modules[folder].append(record)
            contents[tree / folder / path] = (TREE_ROOT / folder / path).read_bytes()
            contents[tree / folder / 'module.json'] = json.dumps({'entries': modules[folder]}).encode()
        contents[tree / 'index.json'] = json.dumps(index).encode()
        return helper, fixture

    def test_norvil_and_snowbo_together_use_authored_slots_forms_and_sound_tables(self):
        helper, fixture = self.downloadable_fixture(('SM', 'NV'))
        installed = helper.export(fixture, cli_args=['--include-food'])
        self.assertNotIn('downloads', installed)
        # After the retail egg, the added eggs the tree holds in tray order (bundle.py DOWNLOADED).
        self.assertEqual([(row['code'], row['tray'], row['slot']) for row in installed['eggs'][1:]], [('NV', 1, 3), ('SM', 1, 6), ('GZ', 2, 1)])
        self.assertEqual([(row['code'], row['textures']) for row in installed['hatchable'][1:3]], [('NV', ['HAIR10']), ('SM', ['ANT4'])])
        files = installed['files']
        for code, folder, forms, voices in (
            ('NV', 'NORVIL', (9, 10, 11), ['EGOT1', 'EGOT2', 'IDL21', *(f'SING{n}' for n in range(1, 9))]),
            ('SM', 'SNOWBO', (10, 11, 12), ['EGOT2', 'SNG10', *(f'SING{n}' for n in (1, 2, 4, 5, 6, 7, 8, 9))]),
        ):
            from tools.petz.assets.kinds import scripts as script_kind
            paths = {'lnz': f'lnz/{code}.lnz', 'little_one': f'lnz/{code}_SMALL.lnz', 'scripts': f'scripts/{code}.json'}
            checks = {f'creatures/{code}/{key}': path for key, path in paths.items()}
            checks.update({f'transforms/{code}/odd/FUTURE{n}': f'lnz/FUTURE{n}.lnz' for n in forms})
            checks.update({f'cat-waves/{code}/{code}_{stem}': f'sounds/{code}_{stem}.wav' for stem in voices})
            for key, path in checks.items():
                raw = (TREE_ROOT / 'eggs' / folder / 'odd' / path).read_bytes()
                if path.endswith('.json'):
                    raw = script_kind.encode_scp(json.loads(raw))
                self.assertEqual(files[key]['resource'], {'size': len(raw), 'sha256': sha256(raw).hexdigest()}, key)
        self.assertNotIn('cat-waves/SM/SM_EGOT1', files)
        self.assertNotIn('cat-waves/SM/SM_SING3', files)

    def test_102_and_skorch_resolve_primary_and_transformed_materials_inside_each_odd(self):
        helper, fixture = self.downloadable_fixture(('DA', 'PF'))
        manifest = helper.export(fixture, include_food=True)
        files = manifest['files']
        self.assertEqual([(row['code'], row['tray'], row['slot']) for row in manifest['eggs'][1:]], [('PF', 1, 11), ('DA', 1, 12), ('GZ', 2, 1)])
        hatchable = {row['code']: row for row in manifest['hatchable']}
        for code, folder, textures, forms, voices in (
            ('DA','eggs/102/odd', ['DALMAT2','DALMAT1','DALMAT4'], range(10,15),
             ['EGOT1', *(f'SING{n}' for n in range(1,7))]),
            ('PF','eggs/SKORCH/odd', ['SNAKE1','A3','LAVA','FEATHERS'], (10,11),
             ['EGOT2','SING9','SING4','SING8', *(f'SNG{n}' for n in range(10,16))]),
        ):
            row = hatchable[code]
            self.assertEqual(row['textures'], textures)
            self.assertEqual(row['textureOverrides'], {stem:f'creatures/{code}/textures/{stem}' for stem in textures})
            original = {r.get('file'):r for r in json.loads((TREE_ROOT / folder / 'module.json').read_text())['entries']}
            for stem, key in row['textureOverrides'].items():
                path = f'bitmaps/{stem}.jxl'
                self.assertEqual(files[key]['source'], {'module':folder, 'type':'BMP', 'name':stem, 'path':path})
                self.assertEqual(files[key]['picture'], {k:original[path][k] for k in ('size','sha256')})
            for key, path in [(f'creatures/{code}/scripts',f'scripts/{code}.json'),
                              (f'creatures/{code}/lnz',f'lnz/{code}.lnz'),
                              (row['littleOne']['file'],f'lnz/{code}_SMALL.lnz'),
                              *((f'transforms/{code}/odd/FUTURE{n}',f'lnz/FUTURE{n}.lnz') for n in forms),
                              *((f'cat-waves/{code}/{code}_{stem}',f'sounds/{code}_{stem}.wav') for stem in voices)]:
                self.assertEqual(files[key]['resource'], {k:original[path][k] for k in ('size','sha256')}, key)

    def test_all_six_downloads_share_one_crate_and_publish_only_jesters_local_animations(self):
        slots = {'NV': (1, 3), 'JE': (1, 5), 'SM': (1, 6), 'PF': (1, 11), 'DA': (1, 12), 'GZ': (2, 1)}
        helper, fixture = self.downloadable_fixture([code for code in slots if code != 'GZ'])
        self.add_stock_shared_animations(fixture)
        result = helper.export(fixture, cli_args=['--include-food'])
        self.assertNotIn('downloads', result)
        eggs = result['eggs']
        self.assertEqual([row['code'] for row in eggs], ['WA', *slots])
        self.assertEqual({row['code']: (row['tray'], row['slot']) for row in eggs[1:]}, slots)
        self.assertEqual([row['code'] for row in result['hatchable']], ['WA', *slots])
        self.assertEqual([row['code'] for row in result['hatchable'] if 'animationOverrides' in row], ['JE'])
        for row in result['hatchable']:
            for key in row.get('textureOverrides', {}).values():
                self.assertIn(key, result['files'], (row['code'], key))

    def test_selected_egg_exports_original_standard_and_retail_brain_rows_separately(self):
        helper, fixture = self.downloadable_fixture(('JE',))
        self.add_stock_shared_animations(fixture)
        tree, out, contents, written, _ = fixture
        folder = 'eggs/JESTER/odx'
        rdb = 'text/JE.rdb'
        source = json.loads((TREE_ROOT / folder / 'module.json').read_text())['entries']
        row = next(entry for entry in source if entry.get('file') == rdb)
        contents[tree/folder/'module.json'] = json.dumps({'entries': [row]}).encode()
        contents[tree/folder/rdb] = (TREE_ROOT/folder/rdb).read_bytes()
        result = helper.export(fixture, include_food=True)
        selected = next(egg for egg in result['hatchable'] if egg['code'] == 'JE')
        self.assertEqual(selected['brainTables'], {'SDB': 'brain/eggs/JE/sdb', 'RDB': 'brain/eggs/JE/rdb'})
        for kind, key in selected['brainTables'].items():
            source_folder = 'eggs/JESTER/odd' if kind == 'SDB' else folder
            path = f'text/JE.{kind.lower()}'
            record = result['files'][key]
            self.assertEqual(record['source'], dict(module=source_folder, type=kind, name='JE', path=path))
            self.assertEqual(written[out/record['file']], (TREE_ROOT/source_folder/path).read_bytes())
        contents[tree/folder/rdb] = b'changed'
        with self.assertRaisesRegex(TreeError, 'JE.rdb is not the file its record names'):
            helper.export(fixture, include_food=True)

    def test_jester_uses_its_header_and_three_clips_with_shared_fallback(self):
        from server.oddballz import ballz
        helper, fixture = self.downloadable_fixture(('JE',))
        self.add_stock_shared_animations(fixture)
        _, out, _, written, _ = fixture
        manifest = helper.export(fixture, include_food=True)
        jester = next(row for row in manifest['hatchable'] if row['code'] == 'JE')
        self.assertEqual(next(egg for egg in manifest['eggs'] if egg['code'] == 'JE')['slot'], 5)
        for row in manifest['hatchable']:
            if row is not jester:
                self.assertNotIn('animationOverrides', row)
        folder = 'eggs/JESTER/odd'
        overrides = jester['animationOverrides']
        self.assertEqual(overrides, {'header':'creatures/JE/header',
                                    'clips':{str(n):f'creatures/JE/animations/{n}' for n in (10,339,340)}})
        files = manifest['files']
        shared = ballz.header(written[out/files['creature/header']['file']])
        for key, name, kind in [(overrides['header'], 'ODD', 'BHD'),
                                *((key, 'ODD' + number, 'BDT') for number, key in overrides['clips'].items())]:
            row = files[key]
            path = f'animations/{name}.{kind.lower()}'
            self.assertEqual(row['source'], {'module':folder, 'type':kind, 'name':name, 'path':path})
            self.assertEqual(written[out/row['file']], (TREE_ROOT/folder/path).read_bytes())
        local = ballz.header(written[out/files[overrides['header']]['file']])
        self.assertEqual((local['balls'], local['frames'], len(local['animations'])), (67,11242,341))
        for number, offsets in enumerate(local['animations']):
            if str(number) in overrides['clips']:
                clip = files[overrides['clips'][str(number)]]
                decoded = ballz.frames(written[out/clip['file']], offsets, local['balls'])
                self.assertEqual(len(decoded['frames']), len(offsets))
            else:
                self.assertEqual(offsets, shared['animations'][number], number)
        self.assertEqual([len(local['animations'][n]) for n in (339,340)], [77,0])

    def test_all_thirteen_tray_tables_resolve_stock_pickup_and_first_visit_wave_bytes(self):
        from tools.oddballz.assets.bundle import _tray_wave_stems
        eggs = json.loads((TREE_ROOT / 'index.json').read_text(encoding='utf-8'))['creatures']
        self.assertEqual(len(eggs), 13)
        for egg in eggs:
            code, folder = egg['code'], TREE_ROOT / egg['egg'] / 'odd'
            table = (folder / 'text' / f'{code}_SND.txt').read_bytes()
            entries = {row['file']: row for row in json.loads((folder / 'module.json').read_text())['entries']
                       if 'file' in row}
            stems = _tray_wave_stems(code, table, entries)
            names = table.decode('latin-1').splitlines()
            referenced = {names[id + 1].split('\\')[-1][:-4] for id in (176,177,214,215,216,217,218,219)}
            self.assertEqual(referenced - set(stems), {'GZ_LAFF5'} if code == 'GZ' else set())
            if code == 'GZ':
                self.assertEqual(names[219], r'PTZFILES\ODD\GZ\SOUNDS\GZ_LAFF5.WAV')
                self.assertIn('GZ_LAFF5', _tray_wave_stems(code, table, {**entries, 'sounds/GZ_LAFF5.wav': {}}))
            for stem in stems:
                row = entries[f'sounds/{stem}.wav']
                self.assertEqual((row['type'], row['name']), ('WAV', stem))
                data = (folder / row['file']).read_bytes()
                self.assertEqual((data[:4], len(data), sha256(data).hexdigest()), (b'RIFF', row['size'], row['sha256']))

    def test_scary_roar_slots_export_egg_owned_waves_with_retail_extension_and_silent_missing_files(self):
        helper, fixture = self.downloadable_fixture(('DA', 'SM', 'NV'))
        tree, out, contents, written, _ = fixture
        manifest = helper.export(fixture, include_food=True)
        files = manifest['files']
        for code, folder in [('WA', 'WA'), ('GZ', 'GRINNZ'), ('DA', '102'), ('NV', 'NORVIL'), ('SM', 'SNOWBO')]:
            root = 'eggs/' + folder
            table = contents[tree / root / 'odd/text' / (code + '_SND.txt')].decode('latin-1').splitlines()
            stems = {PureWindowsPath(name).stem for name in table[245:247]}
            actual = {key.split('/')[-1] for key in files if key.startswith(f'cat-waves/{code}/{code}_ROAR')}
            self.assertEqual(actual, set() if code == 'SM' else stems)
            for stem in actual:
                module = root + ('/odx' if code == 'WA' else '/odd')
                path = 'sounds/' + stem + '.wav'
                record = files[f'cat-waves/{code}/{stem}']
                raw = contents[tree / module / path]
                self.assertEqual(record['source'], dict(module=module, path=path, type='WAV', name=stem))
                self.assertEqual(record['resource'], dict(size=len(raw), sha256=sha256(raw).hexdigest()))
                self.assertEqual(written[out / record['file']], raw)

    def test_original_zott_recall_resolves_five_egg_local_waves(self):
        from tools.oddballz.assets.bundle import _zott_recall_wave_stems
        folder = TREE_ROOT / 'eggs/ZOTT/odd'
        stems = _zott_recall_wave_stems((folder / 'text/AN_SND.txt').read_bytes())
        self.assertEqual(stems, ['AN_ODDD1', 'AN_ODDD2', 'AN_XTRA3', 'AN_XTRA4', 'AN_XTRA5'])
        entries = {r['file']: r for r in json.loads((folder / 'module.json').read_text())['entries'] if 'file' in r}
        for stem in stems:
            path = f'sounds/{stem}.wav'
            row, data = entries[path], (folder / path).read_bytes()
            self.assertEqual((row['type'], row['name'], data[:4]), ('WAV', stem, b'RIFF'))
            self.assertEqual((len(data), sha256(data).hexdigest()), (row['size'], row['sha256']))

    def test_original_singing_slots_resolve_to_51_authenticated_egg_waves(self):
        from tools.oddballz.assets.bundle import _singing_wave_stems
        catalog = [('HK', 'HONKER', 7), ('QP', 'QUADRPUS', 5), ('AN', 'ZOTT', 9), ('WA', 'WALRET', 7),
                   ('DI', 'DYNAROO', 8), ('AE', 'MODVARK', 6), ('LP', 'LIPS', 9)]
        for code, directory, count in catalog:
            folder = TREE_ROOT / 'eggs' / directory / 'odd'
            stems = _singing_wave_stems(code, (folder / 'text' / (code + '_SND.txt')).read_bytes())
            self.assertEqual(len(stems), count, code)
            entries = {r['name']: r for r in json.loads((folder / 'module.json').read_text())['entries']
                       if r.get('type') == 'WAV'}
            for stem in stems:
                row = entries[stem]
                self.assertEqual(row['file'], f'sounds/{stem}.wav')
                data = (folder / row['file']).read_bytes()
                self.assertEqual((data[:4], len(data), sha256(data).hexdigest()), (b'RIFF', row['size'], row['sha256']))

    def test_original_retail_hatch_waves_resolve_two_ids_to_six_unique_resources(self):
        from tools.oddballz.assets.bundle import _hatch_wave_stems
        catalog = [('QP', 'QUADRPUS', 'QP_EGOT1', 47660), ('AN', 'ZOTT', 'AN_EGOT2', 43175),
                   ('WA', 'WALRET', 'WA_EGOT1', 35797), ('DI', 'DYNAROO', 'DI_EGOT2', 28195),
                   ('AE', 'MODVARK', 'AE_EGOT1', 35014), ('LP', 'LIPS', 'LP_EGOT2', 28195)]
        blobs = {}
        for code, directory, stem, size in catalog:
            folder = TREE_ROOT / 'eggs' / directory / 'odd'
            table = (folder / 'text' / (code + '_SND.txt')).read_bytes()
            self.assertEqual(_hatch_wave_stems(code, table), [stem])
            record = next(row for row in json.loads((folder / 'module.json').read_text())['entries']
                          if row.get('type') == 'WAV' and row.get('name') == stem)
            raw = (folder / record['file']).read_bytes()
            self.assertEqual((record['file'], len(raw), sha256(raw).hexdigest()),
                             ('sounds/' + stem + '.wav', size, record['sha256']))
            blobs[record['sha256']] = size
        self.assertEqual((len(blobs), sum(blobs.values())), (6, 218036))

    def test_candidate_catalog_exports_authentic_honker_parents_script_texture_and_egg_sound(self):
        from tests.oddballz.test_oddballz_food_bundle import FoodBundleTests
        from tools.petz.assets.pictures import palettes, expand
        from tools.petz.bundle_jxl import package

        helper = FoodBundleTests()
        fixture = helper.fixture()
        tree, out, contents, written, _ = fixture
        stock = json.loads((TREE_ROOT / 'index.json').read_text(encoding='utf-8'))
        selected = next(egg for egg in stock['creatures'] if egg['code'] == 'HK')
        folder = selected['egg'] + '/odd'
        index = json.loads(contents[tree / 'index.json'])
        index['creatures'].append(selected)
        self.add_odx(fixture, stock, index, selected)
        index['modules'].append(next(row for row in stock['modules'] if row['tree'] == folder))
        doc = (TREE_ROOT / folder / 'module.json').read_bytes()
        contents[tree / folder / 'module.json'] = doc
        entries = {r['file']: r for r in json.loads(doc)['entries'] if 'file' in r}
        for path in ['filmstrips/HK.json', 'filmstrips/HK.jxl', 'lnz/HK.lnz', 'lnz/HK_SMALL.lnz', 'scripts/HK.json',
                     'text/HK.stb', 'text/HK.sdb', 'text/HK_SND.txt', 'sounds/COW.wav', 'sounds/HK_EGOT1.wav', 'sounds/HK_EGOT2.wav',
                     'sounds/HK_ROAR1.wav', 'sounds/HK_ROAR2.wav', 'sounds/HK_EGGG2.wav', 'sounds/HK_EGGG3.wav',
                     *(f'sounds/HK_LAFF{n}.wav' for n in range(1, 7)),
                     *(f'sounds/HK_SING{n}.wav' for n in range(1, 8))]:
            contents[tree / folder / path] = (TREE_ROOT / folder / path).read_bytes()
        plush = next(r for r in stock['files'] if r.get('tree') == 'textures/PLUSH.jxl')
        index['files'].append(plush)
        contents[tree / plush['tree']] = (TREE_ROOT / plush['tree']).read_bytes()
        contents[tree / 'index.json'] = json.dumps(index).encode()
        self.assertNotIn('creatures/HK/lnz', helper.export(fixture)['files'])
        candidate = helper.export(fixture, include_food=True, hatchable=('WA','HK'))
        entry = next(h for h in candidate['hatchable'] if h['code'] == 'HK')
        self.assertEqual(entry['textures'], ['PLUSH', 'HAIR10'])
        self.assertEqual(entry['littleOne'], {'name':'hk_small.lnz', 'file':'creatures/HK/little_one'})
        for key, path in [('creatures/HK/lnz','lnz/HK.lnz'), ('creatures/HK/little_one','lnz/HK_SMALL.lnz'),
                          ('creatures/HK/scripts','scripts/HK.json'), ('cat-sounds/HK','text/HK_SND.txt'),
                          *((f'cat-waves/HK/{stem}', f'sounds/{stem}.wav') for stem in
                            ('COW', 'HK_EGOT1', 'HK_EGOT2', 'HK_EGGG2', 'HK_EGGG3', *(f'HK_LAFF{n}' for n in range(1, 7)),
                             *(f'HK_SING{n}' for n in range(1, 8))))]:
            row = candidate['files'][key]
            original = entries[path]
            self.assertEqual(row['resource'], {'size':original['size'], 'sha256':original['sha256']})
            if path.startswith(('lnz/', 'text/', 'sounds/')):
                self.assertEqual(row['source'], {'module':folder, 'type':original['type'], 'name':original['name'], 'path':path})
            self.assertEqual(row['size'], original['padded'] if path.startswith('lnz/') else original['size'])
            self.assertEqual(written[out / row['file']][:original['size']], contents[tree / folder / path])
        base = json.loads((TREE_ROOT / 'common/base/module.json').read_text(encoding='utf-8'))['entries']
        self.assertEqual(next(row['sha256'] for row in base if row.get('file')=='bitmaps/PLUSH.jxl'), plush['picture']['sha256'])
        packed = package(expand(plush['picture'], palettes(TREE_ROOT)), contents[tree / plush['tree']])
        self.assertEqual((len(packed), plush['picture']['size']), (5114, 9270))


class WithoutATreeTests(unittest.TestCase):
    def test_synthetic_retail_egg_export_keeps_resource_padding_and_texture_budget(self):
        # Real exporter/manifest/hash logic, tiny in-memory resources. Picture packing
        # is a stand-in; no asset tree, codec, file output or original appearance claim.
        tree, out = Path('synthetic-oddballz-tree'), Path('synthetic-oddballz-out')
        contents, modules, written = {}, {}, {}
        textures = {'HK': ['PLUSH', 'HAIR10'], 'QP': ['BLUPURP'], 'AN': ['TERRY_CL', 'ANT6', 'ANT7', 'ANT4'],
                    'WA': ['HAIR10'], 'DI': ['SUEDE10', 'POLKA12', 'POLKA15', 'PURP'],
                    'AE': ['TERRY_CL', 'ELFANT10', 'LEOPARD'], 'LP': ['HAIR10', 'TERRY_CL', 'BLUPURP']}
        index = {'files': [], 'creatures': [dict(code=code, name=code, egg=f'eggs/{code}',
                 origin='retail', tray=1, slot=i + 1) for i, code in enumerate(textures)]}
        index['modules'] = [{'tree': row['egg'] + '/odd', 'install': f"EGGZ/{row['code']}/{row['code']}.ODD"} for row in index['creatures']]

        def add(folder, file, data, picture=None):
            row = dict(file=file, size=len(data), padded=(len(data) + 511) // 512 * 512,
                       sha256=sha256(data).hexdigest())
            if file.startswith('lnz/'):
                row.update(type='LNZ', name=Path(file).stem)
            if file == 'text/ODDSND.txt':
                row.update(type='TXT', name='ODDSND')
            if file.endswith('.wav'):
                row.update(type='WAV', name=Path(file).stem)
            if folder == 'common/retail' and Path(file).stem.startswith(('LOLP', 'SNOW')):
                row.update(type=Path(file).suffix[1:].upper(), name=Path(file).stem)
            if picture is not None:
                row['picture'] = picture
            modules.setdefault(folder, []).append(row)
            contents[tree / folder / file] = data

        def filmstrip(folder, stem):
            tag = stem.encode('ascii')
            add(folder, f'filmstrips/{stem}.flh', b'table:' + tag)
            sheet = b'bitmap:' + tag
            source = f'filmstrips/{stem}.jxl'
            add(folder, source, b'frames:' + tag, {'size': len(sheet), 'sha256': sha256(sheet).hexdigest()})
            contents[tree / folder / source] = b'jxl:' + tag

        add('common/base', 'text/PAL.out', b'palette')
        add('common/base', 'text/ODDSND.txt', b'Sounds root path=Sounds\r\none\r\n\r\n')
        for name in ['EC_OPEN1', 'EC_CLOS1', 'EC_SUCK1']:
            add('sounds/base', f'sounds/{name}.wav', b'WAVE fixture ' + name.encode())
        add('common/base', 'lnz/MASTER.lnz', b'master')
        add('common/base', 'animations/ODD.bhd', bytes(1430))  # zero animation parts
        for stem in ['PLAY', 'SHLF', 'FUNL', 'RGUN', 'VIEW', 'MOLE']:
            filmstrip('common/base', stem)
        for stem in ['BALL', 'FOOD', 'MAGN', 'JACK', 'WIND', 'FIRE', 'DROP']:
            filmstrip('common/retail', stem)
        for path, data in [('lnz/LOLP.lnz', b'model'), ('scripts/LOLP.scp', b'script'),
                           ('animations/LOLP.bhd', bytes(1428) + b'\x02\x00'),
                           ('animations/LOLP0.bdt', b'first'), ('animations/LOLP1.bdt', b'second')]:
            add('common/retail', path, data)
            add('common/retail', path.replace('LOLP', 'SNOW'), data)
        for row in index['creatures']:
            code, folder = row['code'], row['egg'] + '/odd'
            filmstrip(folder, code)
            lnz = ('[Texture List]\r\n' + ''.join(f'\\art\\textures\\{stem.lower()}.bmp 0\r\n' for stem in textures[code]) + '\r\n').encode('ascii')
            add(folder, f'lnz/{code}.lnz', lnz)
            add(folder, f'scripts/{code}.scp', code.encode('ascii'))
        for stem in sorted({stem for rows in textures.values() for stem in rows}):
            data = stem.encode('ascii')
            index['files'].append({'tree': f'textures/{stem}.jxl', 'picture': {'size': len(data), 'sha256': sha256(data).hexdigest()}})
            contents[tree / f'textures/{stem}.jxl'] = data
        contents[tree / 'index.json'] = json.dumps(index).encode()
        for folder, entries in modules.items():
            contents[tree / folder / 'module.json'] = json.dumps({'entries': entries}).encode()

        def write(path, data, **_kwargs):
            self.assertEqual(path.parent, out)
            written[path] = contents[path] = data.encode() if isinstance(data, str) else data
            return len(data)

        with ExitStack() as stack:
            for name, replacement in {
                'is_file': lambda path: path in contents,
                'read_bytes': lambda path: contents[path],
                'read_text': lambda path, **kwargs: contents[path].decode(kwargs.get('encoding', 'utf-8')),
                'write_bytes': write, 'write_text': write,
                'mkdir': lambda path, **kwargs: None,
                'glob': lambda path, pattern: iter(()),
            }.items():
                stack.enter_context(patch.object(Path, name, replacement))
            stack.enter_context(patch('tools.oddballz.assets.bundle.palettes', return_value={}))
            stack.enter_context(patch('tools.oddballz.assets.bundle.expand', side_effect=lambda record, table: record))
            stack.enter_context(patch('tools.oddballz.assets.bundle.package', side_effect=lambda recipe, data: b'packed:' + data))
            manifest = bundle(tree, out)
            retail_module = tree / 'common/retail/module.json'
            for stem in ('WIND', 'FIRE', 'DROP'):
                for suffix in ('flh', 'jxl'):
                    missing = f'filmstrips/{stem}.{suffix}'
                    entries = [row for row in modules['common/retail'] if row['file'] != missing]
                    with self.subTest(missing=missing), patch.dict(contents, {
                        retail_module: json.dumps({'entries': entries}).encode()
                    }), self.assertRaisesRegex(TreeError, f'common/retail has no filmstrip {stem}'):
                        bundle(tree, out)
        self.assertEqual([row['code'] for row in manifest['hatchable']], ['HK', 'QP', 'AN', 'WA', 'DI', 'AE', 'LP'])
        self.assertEqual(next(row for row in manifest['hatchable'] if row['code'] == 'DI')['textures'], textures['DI'])
        files = manifest['files']
        for stem in ('RGUN', 'VIEW', 'MOLE', 'BALL', 'FOOD', 'MAGN', 'JACK', 'WIND', 'FIRE', 'DROP'):
            with self.subTest(stem=stem):
                tag = stem.encode('ascii')
                table, film = files[f'filmstrips/{stem}.flh'], files[f'filmstrips/{stem}.flm']
                self.assertEqual(written[out / table['file']], b'table:' + tag)
                self.assertEqual(written[out / film['file']], b'packed:jxl:' + tag)
                for key, data in [('picture', b'bitmap:' + tag), ('frames', b'frames:' + tag)]:
                    self.assertEqual(film[key], {'size': len(data), 'sha256': sha256(data).hexdigest()})
        for name in ['EC_OPEN1', 'EC_CLOS1', 'EC_SUCK1']:
            row = files[f'sounds/{name}']
            self.assertEqual(written[out / row['file']], b'WAVE fixture ' + name.encode())
            self.assertEqual(row['source'], dict(module='sounds/base', type='WAV', name=name, path=f'sounds/{name}.wav'))
            self.assertEqual(row['resource'], dict(size=row['size'], sha256=row['sha256']))
        for key, path in [('model', 'lnz/LOLP.lnz'), ('scripts', 'scripts/LOLP.scp'), ('header', 'animations/LOLP.bhd'),
                          ('animation0', 'animations/LOLP0.bdt'), ('animation1', 'animations/LOLP1.bdt')]:
            row = files[f'lollipop/{key}']
            raw = contents[tree / 'common/retail' / path]
            self.assertEqual(row['source'], dict(module='common/retail', type=Path(path).suffix[1:].upper(), name=Path(path).stem, path=path))
            self.assertEqual(row['resource'], dict(size=len(raw), sha256=sha256(raw).hexdigest()))
            self.assertEqual(written[out / row['file']], raw + bytes((-len(raw)) % 512) if key == 'model' else raw)
        for key in ('model', 'scripts', 'header', 'animation0', 'animation1'):
            row = files['snow/' + key]
            source = files['lollipop/' + key]['source']
            self.assertEqual(row['source'], {k: v.replace('LOLP', 'SNOW') for k, v in source.items()})
        self.assertEqual(len(files), 88)  # The stock models also link seven Little one LNZs.
        self.assertEqual({key for key in files if key.startswith('textures/')},
                         {f'textures/{stem}.bmp' for rows in textures.values() for stem in rows})
        self.assertEqual(files['creatures/HK/scripts']['sha256'], sha256(b'HK').hexdigest())
        for name, source, padded in [('lnz', 'lnz/DI.lnz', True), ('scripts', 'scripts/DI.scp', False)]:
            raw = contents[tree / 'eggs/DI/odd' / source]
            row = files[f'creatures/DI/{name}']
            expected = raw + bytes((-len(raw)) % 512) if padded else raw
            self.assertEqual(written[out / row['file']], expected)
            self.assertEqual(row['resource'], {'size': len(raw), 'sha256': sha256(raw).hexdigest()})
        self.assertEqual(json.loads(written[out / 'manifest.json']), manifest)

    def test_a_folder_that_is_not_a_tree_is_refused_and_nothing_is_written(self):
        with tempfile.TemporaryDirectory() as directory:
            out = Path(directory) / 'out'
            with self.assertRaisesRegex(TreeError, 'not an Oddballz asset tree'):
                bundle(Path(directory) / 'missing', out)
            self.assertFalse(out.exists())
        self.assertEqual(BUNDLE_ROOT, BUILD_ROOT / 'bundle')


@unittest.skipUnless(shutil.which('node'), 'needs Node.js, as the bundle does for its sounds')
class SoundPackageTests(unittest.TestCase):
    """The writer's step for sounds with files made here: Node, through tools/petz/bundle_formats.mjs."""

    @staticmethod
    def wave(samples, kind=1):
        # 16-bit PCM, one channel, 22050 Hz; kind is the format tag (1 is PCM).
        data = struct.pack(f'<{len(samples)}h', *samples)
        return (b'RIFF' + struct.pack('<I', 36 + len(data)) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, kind, 1, 22050, 44100, 2, 16)
                + b'data' + struct.pack('<I', len(data)) + data)

    @staticmethod
    def bdt_v11(balls, frames, text=b'(c) PF.Magic\0'):
        body = bytearray()
        for bounds, word, positions, changes in frames:
            body += struct.pack('<7h', *bounds, word)
            body += struct.pack(f'<{3 * balls}h', *positions)
            body += struct.pack('<h', len(changes))
            for ball, delta in changes:
                body += struct.pack('<2h', ball, delta)
        total = 6 + len(text) + len(body)
        return struct.pack('<IH', total, 11) + text + bytes(body)

    def test_a_pcm_sound_is_packed_and_everything_else_is_left_as_it_is(self):
        seed, samples = 1, []
        for i in range(20000):  # a tone under a little noise: far smaller as FLAC than as brotli
            seed = (seed * 1103515245 + 12345) & 0xffffffff
            samples.append(round(8000 * math.sin(i / 50)) + (seed >> 16) % 9 - 4)
        tone = self.wave(samples)
        made = sound_packages({'tone': tone, 'again': tone, 'adpcm': self.wave(samples[:400], kind=2), 'text': b'not a sound', 'short': b'RIFF'})
        self.assertEqual(sorted(made), ['again', 'tone'])
        package = made['tone']
        self.assertEqual(made['again'], package)
        self.assertEqual(package[:8], b'PZSF\x01\x00\x00\x00')
        length = struct.unpack_from('<I', package, 8)[0]
        recipe = json.loads(package[12:12 + length])
        self.assertEqual((recipe['format'], recipe['size'], recipe['sha256'], recipe['head']),
                         ('petz-sound-flac-v1', len(tone), sha256(tone).hexdigest(), tone[:44].hex()))
        self.assertEqual(package[12 + length:16 + length], b'fLaC')
        self.assertLess(len(package), len(tone) // 2)
        self.assertEqual(sound_packages({'text': b'not a sound'}), {})

    def test_version_11_animations_pack_with_sounds_in_one_bridge_step(self):
        tone = self.wave([round(7000 * math.sin(i / 40)) + (i * 17) % 7 - 3 for i in range(12000)])
        balls = 16
        frames = []
        for f in range(32):
            positions = []
            for b in range(balls):
                positions.extend((200 + b * 11 + f * 3 + (f & 1), -200 + b * 5 - f * 2, 300 + b * 7 + f * 4))
            frames.append(((-290, -290, -260, 290, 260, 260), 1 if f == 0 else 2 if f == 31 else 0, positions, [(f % balls, 2)]))
        clip = self.bdt_v11(balls, frames)
        empty = self.bdt_v11(balls, [])
        waves, anims = format_packages({'tone': tone, 'text': b'not a sound'},
                                       {'clip': clip, 'again': clip, 'empty': empty, 'plain': b'not a bdt'},
                                       [67, balls, 9])
        self.assertEqual(sorted(waves), ['tone'])
        self.assertEqual(sorted(anims), ['again', 'clip'])
        self.assertEqual(anims['clip'], anims['again'])
        packed = anims['clip']
        self.assertEqual(packed[:8], b'PZAN\x02\x00\x00\x00')
        self.assertEqual(struct.unpack_from('<4I', packed, 8), (len(clip), 19, balls, 32))
        self.assertEqual(packed[24:56].hex(), sha256(clip).hexdigest())
        self.assertEqual(len(packed), 56 + len(clip))

    def test_without_node_a_bundle_with_sounds_stops_and_one_without_them_does_not_need_it(self):
        clip = self.bdt_v11(2, [((0, 0, 0, 1, 1, 1), 3, [1, 2, 3, 4, 5, 6], [])])
        with patch('tools.oddballz.assets.bundle.shutil.which', return_value=None):
            self.assertEqual(sound_packages({'text': b'not a sound'}), {})
            self.assertEqual(format_packages({'text': b'not a sound'}, {'standin': b'not a bdt'}, [67]), ({}, {}))
            with self.assertRaisesRegex(TreeError, 'need Node.js'):
                sound_packages({'tone': self.wave([0, 1, 2, 3])})
            with self.assertRaisesRegex(TreeError, 'need Node.js'):
                format_packages({}, {'clip': clip}, [2])


@unittest.skipUnless(HAS_TREE, 'needs the asset tree resources/oddballz/')
class BundleTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.directory = tempfile.TemporaryDirectory()
        cls.out = Path(cls.directory.name) / 'bundle'
        cls.manifest = bundle(TREE_ROOT, cls.out)
        cls.index = json.loads((TREE_ROOT / 'index.json').read_text(encoding='utf-8'))

    @classmethod
    def tearDownClass(cls):
        cls.directory.cleanup()

    def module(self, folder):
        return {entry['file']: entry for entry in json.loads((TREE_ROOT / folder / 'module.json').read_text(encoding='utf-8'))['entries'] if 'file' in entry}

    def test_the_manifest_names_every_file_by_its_content_and_the_folder_holds_nothing_else(self):
        manifest = self.manifest
        self.assertEqual(manifest, json.loads((self.out / 'manifest.json').read_text(encoding='utf-8')))
        self.assertEqual((manifest['format'], FORMAT), ('oddballz-bundle-v1',) * 2)
        self.assertEqual(sorted(manifest), ['brain', 'creature', 'cursors', 'eggs', 'files', 'format', 'hatchable', 'playpens'])
        self.assertEqual(manifest['brain'], {'file': 'brain/defaults'})
        brain = manifest['files']['brain/defaults']
        self.assertEqual((brain['size'], brain['sha256']), (5276, 'c478ea3cc1a91116fc3a98960bad52bf4e08b4302b9e643f48ac0592e9f0d4ec'))
        for name, row in manifest['files'].items():
            with self.subTest(name=name):
                data = (self.out / row['file']).read_bytes()
                self.assertEqual((row['file'], row['size']), (sha256(data).hexdigest() + '.bin', len(data)))
                self.assertEqual(row['sha256'] + '.bin', row['file'])
        self.assertEqual({path.name for path in self.out.iterdir()}, {row['file'] for row in manifest['files'].values()} | {'manifest.json'})
        # 1 palette, thirteen shared strips, seven eggs and six downloadable eggs as a frame table and a sheet each, 33
        # backgrounds, the creature's two LNZ, animations' header, script library and animations, 13 textures, two LNZs and a
        # script library for each of the seven creatures that hatch, and the cursors.
        self.assertEqual(len(manifest['files']), 1 + 2 * (13 + 7 + 6) + 33 + 5 + 13 + 3 * 7 + 1 + 1 + 3 + 10 + 7 + 1)  # ODDSND, funnel WAVs, LOLP/SNOW, tip strings, Brain

    def test_pictures_travel_as_jpeg_xl_packages_with_the_trees_own_stream_and_never_as_bitmaps_or_frames(self):
        tables = self.index['pictures']['palettes']
        for name, row in self.manifest['files'].items():
            data = (self.out / row['file']).read_bytes()
            with self.subTest(name=name):
                self.assertNotEqual(data[:2], b'BM')
                self.assertEqual('picture' in row, name.endswith(('.flm', '.bmp')))
                if 'picture' not in row:
                    continue
                # A package: 'PZJX', version 1, the recipe's JSON, then the codestream (FF 0A).
                self.assertEqual(data[:8], b'PZJX\x01\x00\x00\x00')
                length = struct.unpack_from('<I', data, 8)[0]
                recipe = json.loads(data[12:12 + length])
                self.assertEqual(data[12 + length:14 + length], b'\xff\x0a')
                self.assertEqual((recipe['format'], recipe['size'], recipe['sha256']), ('petz-picture-jxl-v1', row['picture']['size'], row['picture']['sha256']))
                self.assertEqual(recipe['bits'], 8)
                self.assertNotIn('palette', recipe)  # the colour table is back in its head
                self.assertTrue(any(recipe['head'].endswith(table) for table in tables.values()))

    def test_pcm_sounds_travel_as_sound_packages_and_never_beside_their_wav_files(self):
        base, packed = self.module('sounds/base'), 0
        for stem in ('EC_OPEN1', 'EC_CLOS1', 'EC_SUCK1'):
            with self.subTest(stem=stem):
                entry, row = base[f'sounds/{stem}.wav'], self.manifest['files'][f'sounds/{stem}']
                original = (TREE_ROOT / 'sounds/base' / entry['file']).read_bytes()
                record = {'size': entry['size'], 'sha256': entry['sha256']}
                self.assertEqual((len(original), sha256(original).hexdigest()), (entry['size'], entry['sha256']))
                self.assertEqual(row['resource'], record)
                data = (self.out / row['file']).read_bytes()
                if 'sound' not in row:  # a package that is not smaller: the file itself
                    self.assertEqual(data, original)
                    continue
                packed += 1
                self.assertEqual(row['sound'], record)
                # A package: 'PZSF', version 1, the recipe's JSON, then the FLAC stream.
                self.assertEqual(data[:8], b'PZSF\x01\x00\x00\x00')
                length = struct.unpack_from('<I', data, 8)[0]
                recipe = json.loads(data[12:12 + length])
                self.assertEqual(data[12 + length:16 + length], b'fLaC')
                self.assertEqual((recipe['format'], recipe['size'], recipe['sha256']), ('petz-sound-flac-v1', entry['size'], entry['sha256']))
                self.assertEqual(bytes.fromhex(recipe['head']), original[:len(recipe['head']) // 2])
                self.assertLess(len(data), len(original))
                self.assertFalse((self.out / (entry['sha256'] + '.bin')).exists())
        self.assertGreater(packed, 0)
        self.assertEqual({name for name, row in self.manifest['files'].items() if 'sound' in row} - {f'sounds/{stem}' for stem in ('EC_OPEN1', 'EC_CLOS1', 'EC_SUCK1')}, set())

    def test_filmstrips_carry_the_records_of_their_original_flm_and_frame_table(self):
        base = self.module('common/base')
        for stem in ('PLAY', 'SHLF', 'FUNL', 'RGUN', 'VIEW', 'MOLE', 'BALL', 'FOOD', 'MAGN', 'JACK', 'WIND', 'FIRE', 'DROP'):
            with self.subTest(stem=stem):
                folder = 'common/retail' if stem in ('BALL', 'FOOD', 'MAGN', 'JACK', 'WIND', 'FIRE', 'DROP') else 'common/base'
                entries = self.module(folder) if folder == 'common/retail' else base
                table, sheet = entries[f'filmstrips/{stem}.json'], entries[f'filmstrips/{stem}.jxl']
                self.assertEqual((sheet['type'], table['type']), ('FLM', 'FLH'))
                self.assertEqual(self.manifest['files'][f'filmstrips/{stem}.flh']['sha256'], table['sha256'])
                row = self.manifest['files'][f'filmstrips/{stem}.flm']
                self.assertEqual(row['frames'], {'size': sheet['size'], 'sha256': sheet['sha256']})
                self.assertEqual(row['picture']['sha256'], sheet['picture']['sha256'])
                jxl = (TREE_ROOT / folder / sheet['file']).read_bytes()
                self.assertTrue((self.out / row['file']).read_bytes().endswith(jxl))
        self.assertEqual((self.out / self.manifest['files']['palette']['file']).read_bytes(), (TREE_ROOT / 'common/base/text/PAL.out').read_bytes())

    def test_the_eggs_are_the_installed_ones_with_their_tags_and_the_backgrounds_are_the_playpens(self):
        eggs = {egg['code']: (egg['name'], egg['tray'], egg['slot']) for egg in self.manifest['eggs']}
        self.assertEqual(eggs, {'HK': ('Honker', 1, 1), 'QP': ('Quadrapus', 1, 2), 'AN': ('Zott', 1, 4), 'WA': ('Walret', 1, 7),
                                'DI': ('Dynaroo', 1, 8), 'AE': ('Modvark', 1, 9), 'LP': ('Lips', 1, 10)})
        # This bundle (no food: the earlier milestones') keeps the retail disk's seven in its crate; the six added eggs
        # are listed, and hatch, in the playpen that is served (include_food). No catalog of eggs to install is left.
        self.assertNotIn('downloads', self.manifest)
        self.assertEqual([sorted(egg) for egg in self.manifest['eggs']], [['code', 'name', 'slot', 'sourceModule', 'tray']] * 7)
        original_modules = {row['tree']: row['install'] for row in self.index['modules']}
        catalog = {row['code']: row for row in self.index['creatures']}
        for egg in self.manifest['eggs']:
            self.assertEqual(egg['sourceModule'], original_modules[catalog[egg['code']]['egg'] + '/odd'])
        self.assertEqual(len(catalog), 13)
        for code in catalog:
            self.assertIn(f'eggs/{code}.flh', self.manifest['files'])
            self.assertIn('frames', self.manifest['files'][f'eggs/{code}.flm'])
        # Jester's TAG is in the base library too; its egg is not in this bundle's crate.
        self.assertTrue((TREE_ROOT / 'common/base/text/JE.tag').is_file())
        self.assertNotIn('JE', eggs)
        files = {Path(row['tree']).stem: row for row in self.index['files'] if row.get('tree', '').startswith('playpens/')}
        self.assertEqual(self.manifest['playpens'], sorted(files))
        self.assertEqual(len(files), 33)
        for stem, row in files.items():
            self.assertEqual(self.manifest['files'][f'playpens/{stem}.bmp']['picture'], {'size': row['size'], 'sha256': row['sha256']})

    def test_the_creature_walret_its_files_as_the_program_reads_them(self):
        self.assertEqual(self.manifest['creature'], {'code': 'WA', 'name': 'Walret', 'animation': 1, 'frame': 0, 'textures': ['HAIR10']})
        from tools.petz.assets.kinds import scripts as script_kind
        for name, folder, file, padded in (('creature/lnz', 'eggs/WALRET/odd', 'lnz/WA.lnz', True), ('creature/master', 'common/base', 'lnz/MASTER.lnz', True),
                                           ('creature/header', 'common/base', 'animations/ODD.bhd', False), ('creature/scripts', 'eggs/WALRET/odd', 'scripts/WA.json', False)):
            with self.subTest(name=name):
                entry, row = self.module(folder)[file], self.manifest['files'][name]
                data, original = (self.out / row['file']).read_bytes(), (TREE_ROOT / folder / file).read_bytes()
                if file.endswith('.json'):
                    original = script_kind.encode_scp(json.loads(original))
                # An LNZ at its padded length (the program reads the resource so; its padding is zeros), the rest as they are.
                self.assertEqual(data, original + bytes(entry['padded'] - entry['size']) if padded else original)
                self.assertEqual(row['resource'], {'size': entry['size'], 'sha256': entry['sha256']})
        # Every animation of the ODD set, ODD0 to ODD339 in order, each from the one library that holds it (102 in the
        # base library, 238 in the retail one), its record a part of the row.
        row, base, retail = self.manifest['files']['creature/animations'], self.module('common/base'), self.module('common/retail')
        entries = [base.get(f'animations/ODD{n}.bdt') or retail[f'animations/ODD{n}.bdt'] for n in range(340)]
        self.assertEqual(sum(f'animations/ODD{n}.bdt' in base for n in range(340)), 102)
        self.assertEqual(row['parts'], [{'size': entry['size'], 'sha256': entry['sha256']} for entry in entries])
        expected = b''.join((TREE_ROOT / ('common/base' if f'animations/ODD{n}.bdt' in base else 'common/retail') / entry['file']).read_bytes() for n, entry in enumerate(entries))
        self.assertEqual(len(expected), 4845140)
        self.assertEqual(row['animations'], {'size': len(expected), 'sha256': sha256(expected).hexdigest()})
        data = (self.out / row['file']).read_bytes()
        self.assertEqual(data[:5], b'PZJF\x02')
        self.assertFalse((self.out / (row['animations']['sha256'] + '.bin')).exists())
        self.assertEqual(rebuilt(self.out / row['file'], row['animations']['size'], row['animations']['sha256']), expected)
        texture = next(row for row in self.index['files'] if row.get('tree') == 'textures/HAIR10.jxl')
        self.assertEqual(texture['install'], 'art/textures/HAIR10.BMP')
        self.assertEqual(self.manifest['files']['textures/HAIR10.bmp']['picture'], {'size': texture['size'], 'sha256': texture['sha256']})

    def test_the_creatures_that_hatch_and_the_cursors_as_the_tree_keeps_them(self):
        # The retail eggs whose creature the port draws (milestone 6), each with the textures its [Texture List] names.
        self.assertEqual([{key: row[key] for key in ('code', 'name', 'textures')} for row in self.manifest['hatchable']], [{'code': 'HK', 'name': 'Honker', 'textures': ['PLUSH', 'HAIR10']},
                                                      {'code': 'QP', 'name': 'Quadrapus', 'textures': ['BLUPURP']},
                                                      {'code': 'AN', 'name': 'Zott', 'textures': ['TERRY_CL', 'ANT6', 'ANT7', 'ANT4']},
                                                      {'code': 'WA', 'name': 'Walret', 'textures': ['HAIR10']},
                                                      {'code': 'DI', 'name': 'Dynaroo', 'textures': ['SUEDE10', 'POLKA12', 'POLKA15', 'PURP']},
                                                      {'code': 'AE', 'name': 'Modvark', 'textures': ['TERRY_CL', 'ELFANT10', 'LEOPARD']},
                                                      {'code': 'LP', 'name': 'Lips', 'textures': ['HAIR10', 'TERRY_CL', 'BLUPURP']}])
        eggs = {row['code']: row['egg'] for row in self.index['creatures']}
        from tools.petz.assets.kinds import scripts as script_kind
        for creature in self.manifest['hatchable']:
            code = creature['code']
            self.assertEqual(creature['littleOne'], {'name': code.lower() + '_small.lnz', 'file': f'creatures/{code}/little_one'})
            for name, file, padded in ((f'creatures/{code}/lnz', f'lnz/{code}.lnz', True), (f'creatures/{code}/scripts', f'scripts/{code}.json', False), (f'creatures/{code}/little_one', f'lnz/{code}_SMALL.lnz', True)):
                with self.subTest(name=name):
                    entry, row = self.module(f'{eggs[code]}/odd')[file], self.manifest['files'][name]
                    data, original = (self.out / row['file']).read_bytes(), (TREE_ROOT / f'{eggs[code]}/odd' / file).read_bytes()
                    if file.endswith('.json'):
                        original = script_kind.encode_scp(json.loads(original))
                    self.assertEqual(data, original + bytes(entry['padded'] - entry['size']) if padded else original)
                    self.assertEqual(row['resource'], {'size': entry['size'], 'sha256': entry['sha256']})
            for stem in creature['textures']:
                texture = next(row for row in self.index['files'] if row.get('tree') == f'textures/{stem}.jxl')
                self.assertEqual(self.manifest['files'][f'textures/{stem}.bmp']['picture'], {'size': texture['size'], 'sha256': texture['sha256']})
        # The program's 70 cursors, in number order, each .cur file of the tree as it is (one image, its hotspot).
        files = sorted((TREE_ROOT / 'program' / 'cursors').glob('*.cur'), key=lambda path: int(path.stem))
        self.assertEqual(self.manifest['cursors'], [int(path.stem) for path in files])
        self.assertEqual((len(files), self.manifest['cursors'][:8]), (70, [1000, 1001, 1002, 1003, 1004, 1005, 1006, 1020]))
        row, data = self.manifest['files']['cursors'], [path.read_bytes() for path in files]
        self.assertEqual((self.out / row['file']).read_bytes(), b''.join(data))
        self.assertEqual(row['parts'], [{'size': len(cur), 'sha256': sha256(cur).hexdigest()} for cur in data])
        self.assertTrue(all(cur[:6] == b'\x00\x00\x02\x00\x01\x00' for cur in data))

    def test_a_second_run_rewrites_no_file_and_removes_a_file_that_no_longer_belongs(self):
        before = {path.name: path.stat().st_mtime_ns for path in self.out.iterdir() if path.suffix == '.bin'}
        stale = self.out / ('0' * 64 + '.bin')
        stale.write_bytes(b'stale')
        self.assertEqual(bundle(TREE_ROOT, self.out), self.manifest)
        self.assertFalse(stale.exists())
        self.assertEqual({path.name: path.stat().st_mtime_ns for path in self.out.iterdir() if path.suffix == '.bin'}, before)


class PhotoPictureTests(unittest.TestCase):
    """The Photo window's pictures (bundle.py PHOTO_PICTURES): Petz 5 program bitmaps, read from the shared folder that
    keeps the only tracked copy with the Petz asset tool's record, and carried by the Oddballz bundle as picture
    items read on demand."""

    def photo_folder(self, folder, change=None):
        rows = [{'file': f'{number}.jxl', 'module': 'program', 'path': f'bitmaps/{number}.jxl', 'type': 2, 'name': number, 'size': 100,
                 'picture': {'format': 'petz-picture-jxl-v1', 'size': 114, 'sha256': '0' * 64, 'width': 2, 'height': 2, 'bits': 24, 'head': '', 'tail': ''}}
                for _, number in PHOTO_PICTURES]
        folder.mkdir(parents=True)
        for row in rows:
            (folder / row['file']).write_bytes(b'\xff\x0a' + bytes([row['name']]))
        if change:
            change(rows, folder)
        (folder / 'index.json').write_text(json.dumps({'format': 'petz-outside-files-v1', 'files': rows}), encoding='utf-8')
        return folder

    def test_the_six_pictures_are_the_petz_program_records_and_anything_else_is_refused(self):
        from tools.oddballz.assets.bundle import _photo_pictures
        self.assertEqual(PHOTO_PICTURES, (('photo/camera', 234), ('photo/postcard-window', 233), ('photo/postcards/1', 230),
                                          ('photo/postcards/2', 229), ('photo/postcards/3', 227), ('photo/postcards/4', 228)))
        with tempfile.TemporaryDirectory() as temp:
            tree = self.photo_folder(Path(temp) / 'photo')
            found = _photo_pictures(tree)
            self.assertEqual([(key, number) for key, number, _, _, _ in found], list(PHOTO_PICTURES))
            for _, number, path, record, where in found:
                self.assertEqual((path, record['size'], where), (tree / f'{number}.jxl', 114, f'bitmaps/{number}.jxl'))
            changes = {'no record': lambda rows, folder: rows.pop(0),
                       'no file': lambda rows, folder: (folder / '228.jxl').unlink(),
                       'a colour table': lambda rows, folder: rows[2]['picture'].update(bits=8),
                       'another resource size': lambda rows, folder: rows[3].update(size=99),
                       'another type': lambda rows, folder: rows[5].update(type=3),
                       'another module': lambda rows, folder: rows[4].update(module='common')}
            for name, change in changes.items():
                with self.subTest(name=name), self.assertRaisesRegex(TreeError, 'has no program bitmap 2'):
                    _photo_pictures(self.photo_folder(Path(temp) / name.replace(' ', '-'), change))

    def test_the_command_line_gives_only_the_served_bundle_of_the_projects_own_tree_the_pictures_by_default(self):
        # --include-food of the tracked tree is what the workflows publish: it names the shared pictures' folder itself,
        # so it is refused where that folder is absent. Another tree's bundle, or one without the food owners, has no
        # pictures unless --photo-tree names their folder.
        import io
        from contextlib import redirect_stdout
        from tools.oddballz.assets import __main__ as command
        seen = []

        def made(tree, out, **options):
            seen.append(options['photo_tree'])
            return {'files': {}, 'packets': {}}
        for more in ([ '--include-food'], [], ['--include-food', '--tree', 'elsewhere'], ['--tree', 'elsewhere', '--photo-tree', 'pictures']):
            with patch.object(command, 'bundle', made), patch('sys.argv', ['oddballz_assets', 'bundle', '--out', 'out', *more]), redirect_stdout(io.StringIO()):
                self.assertEqual(command.main(), 0, more)
        self.assertEqual(seen, [PHOTO_TREE, None, None, Path('pictures')])
        self.assertEqual(PHOTO_TREE, TREE_ROOT.parent / 'shared' / 'photo')

    def test_a_missing_picture_folder_is_refused_before_anything_is_written(self):
        with tempfile.TemporaryDirectory() as temp:
            tree, out = Path(temp) / 'tree', Path(temp) / 'out'
            tree.mkdir()
            (tree / 'index.json').write_text('{}', encoding='utf-8')
            with self.assertRaisesRegex(TreeError, "not the folder the Photo window's pictures come from"):
                bundle(tree, out, photo_tree=Path(temp) / 'absent')
            self.assertFalse(out.exists())

    @unittest.skipUnless(HAS_TREE and (PHOTO_TREE / 'index.json').is_file(), 'needs the committed Oddballz tree and the shared pictures (resources/shared/photo/)')
    def test_the_served_bundle_carries_each_picture_on_demand_as_the_petz_trees_own_stream(self):
        records = {row['name']: row for row in json.loads((PHOTO_TREE / 'index.json').read_text(encoding='utf-8'))['files']}
        with tempfile.TemporaryDirectory() as temp:
            out = Path(temp)
            manifest = bundle(TREE_ROOT, out, include_food=True, packets=True, photo_tree=PHOTO_TREE)
            self.assertEqual(sorted(name for name in manifest['files'] if name.startswith('photo/')), sorted(key for key, _ in PHOTO_PICTURES))
            for key, number in PHOTO_PICTURES:
                with self.subTest(key=key):
                    row, record = manifest['files'][key], records[number]['picture']
                    self.assertNotIn('packet', row)  # read when the Photo window opens, not at the start
                    self.assertEqual(row['picture'], {'size': record['size'], 'sha256': record['sha256']})
                    self.assertEqual(row['source'], {'game': 'petz', 'module': 'program', 'type': 2, 'name': number, 'path': f'bitmaps/{number}.jxl'})
                    data = (out / row['file']).read_bytes()
                    self.assertEqual((data[:8], row['file'], row['size']), (b'PZJX\x01\x00\x00\x00', sha256(data).hexdigest() + '.bin', len(data)))
                    length = struct.unpack_from('<I', data, 8)[0]
                    recipe = json.loads(data[12:12 + length])
                    self.assertEqual((recipe['format'], recipe['size'], recipe['sha256'], recipe['bits']),
                                     ('petz-picture-jxl-v1', record['size'], record['sha256'], 24))
                    self.assertEqual(data[12 + length:], (PHOTO_TREE / f'{number}.jxl').read_bytes())
            sizes = {key: (records[number]['picture']['width'], records[number]['picture']['height']) for key, number in PHOTO_PICTURES}
            self.assertEqual(sizes, {'photo/camera': (42, 42), 'photo/postcard-window': (42, 42), **{f'photo/postcards/{n}': (432, 306) for n in (1, 2, 3, 4)}})
            # The same bundle without the pictures' folder has every other item and none of these.
            self.assertEqual(len(manifest['files']), len(bundle(TREE_ROOT, out, include_food=True, packets=True)['files']) + len(PHOTO_PICTURES))


if __name__ == '__main__':
    unittest.main()
