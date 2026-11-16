"""The Oddballz bundle (tools/oddballz_assets/bundle.py): what the Oddballz page loads, written from assets-oddballz/.

Needs the asset tree for everything but the refusal of a folder that is not one; skipped without it, with the reason.
What the page makes of the bundle is checked in tests/oddballz-playpen.test.mjs.
"""
from hashlib import sha256
import json
from pathlib import Path
import struct
import tempfile
import unittest

from tools.oddballz_assets.bundle import BUNDLE_ROOT, FORMAT, bundle
from tools.oddballz_assets.tree import BUILD_ROOT, TREE_ROOT, TreeError

HAS_TREE = (TREE_ROOT / 'index.json').is_file()


class WithoutATreeTests(unittest.TestCase):
    def test_a_folder_that_is_not_a_tree_is_refused_and_nothing_is_written(self):
        with tempfile.TemporaryDirectory() as directory:
            out = Path(directory) / 'out'
            with self.assertRaisesRegex(TreeError, 'not an Oddballz asset tree'):
                bundle(Path(directory) / 'missing', out)
            self.assertFalse(out.exists())
        self.assertEqual(BUNDLE_ROOT, BUILD_ROOT / 'bundle')


@unittest.skipUnless(HAS_TREE, 'needs the asset tree assets-oddballz/')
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
        self.assertEqual(sorted(manifest), ['creature', 'cursors', 'downloads', 'eggs', 'files', 'format', 'hatchable', 'playpens'])
        for name, row in manifest['files'].items():
            with self.subTest(name=name):
                data = (self.out / row['file']).read_bytes()
                self.assertEqual((row['file'], row['size']), (sha256(data).hexdigest() + '.bin', len(data)))
                self.assertEqual(row['sha256'] + '.bin', row['file'])
        self.assertEqual({path.name for path in self.out.iterdir()}, {row['file'] for row in manifest['files'].values()} | {'manifest.json'})
        # 1 palette, PLAY, SHLF and FUNL, seven eggs and six downloadable eggs as a frame table and a sheet each, 24
        # backgrounds, the creature's two LNZ, animations' header, script library and animations, 8 textures, an LNZ and a
        # script library for each of the five creatures that hatch, and the cursors.
        self.assertEqual(len(manifest['files']), 1 + 2 * (3 + 7 + 6) + 24 + 5 + 8 + 2 * 5 + 1)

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

    def test_filmstrips_carry_the_records_of_their_original_flm_and_frame_table(self):
        base = self.module('common/base')
        for stem in ('PLAY', 'SHLF', 'FUNL'):
            with self.subTest(stem=stem):
                table, sheet = base[f'filmstrips/{stem}.flh'], base[f'filmstrips/{stem}.jxl']
                self.assertEqual((sheet['type'], table['type']), ('FLM', 'FLH'))
                self.assertEqual(self.manifest['files'][f'filmstrips/{stem}.flh']['sha256'], table['sha256'])
                row = self.manifest['files'][f'filmstrips/{stem}.flm']
                self.assertEqual(row['frames'], {'size': sheet['size'], 'sha256': sheet['sha256']})
                self.assertEqual(row['picture']['sha256'], sheet['picture']['sha256'])
                jxl = (TREE_ROOT / 'common/base' / sheet['file']).read_bytes()
                self.assertTrue((self.out / row['file']).read_bytes().endswith(jxl))
        self.assertEqual((self.out / self.manifest['files']['palette']['file']).read_bytes(), (TREE_ROOT / 'common/base/text/PAL.out').read_bytes())

    def test_the_eggs_are_the_installed_ones_with_their_tags_and_the_backgrounds_are_the_playpens(self):
        eggs = {egg['code']: (egg['name'], egg['tray'], egg['slot']) for egg in self.manifest['eggs']}
        self.assertEqual(eggs, {'HK': ('Honker', 1, 1), 'QP': ('Quadrapus', 1, 2), 'AN': ('Zott', 1, 4), 'WA': ('Walret', 1, 7),
                                'DI': ('Dynaroo', 1, 8), 'AE': ('Modvark', 1, 9), 'LP': ('Lips', 1, 10)})
        # The downloadable eggs are listed apart, so that the crate of a first start keeps the retail disk's seven.
        downloads = {egg['code']: (egg['name'], egg['tray'], egg['slot']) for egg in self.manifest['downloads']}
        self.assertEqual(downloads, {'NV': ('Norvil', 1, 3), 'JE': ('Jester', 1, 5), 'SM': ('Snowbo', 1, 6), 'PF': ('Skorch', 1, 11),
                                     'DA': ('102', 1, 12), 'GZ': ('Grinnz', 2, 1)})
        self.assertEqual([sorted(egg) for egg in self.manifest['eggs'] + self.manifest['downloads']], [['code', 'name', 'slot', 'tray']] * 13)
        for code in eggs | downloads:
            self.assertIn(f'eggs/{code}.flh', self.manifest['files'])
            self.assertIn('frames', self.manifest['files'][f'eggs/{code}.flm'])
        # Jester's TAG is in the base library too; its egg is a download, so it is not in the crate.
        self.assertTrue((TREE_ROOT / 'common/base/text/JE.tag').is_file())
        self.assertNotIn('JE', eggs)
        files = {Path(row['tree']).stem: row for row in self.index['files'] if row.get('tree', '').startswith('playpens/')}
        self.assertEqual(self.manifest['playpens'], sorted(files))
        self.assertEqual(len(files), 24)
        for stem, row in files.items():
            self.assertEqual(self.manifest['files'][f'playpens/{stem}.bmp']['picture'], {'size': row['size'], 'sha256': row['sha256']})

    def test_the_creature_walret_its_files_as_the_program_reads_them(self):
        self.assertEqual(self.manifest['creature'], {'code': 'WA', 'name': 'Walret', 'animation': 1, 'frame': 0, 'textures': ['HAIR10']})
        for name, folder, file, padded in (('creature/lnz', 'eggs/WALRET/odd', 'lnz/WA.lnz', True), ('creature/master', 'common/base', 'lnz/MASTER.lnz', True),
                                           ('creature/header', 'common/base', 'animations/ODD.bhd', False), ('creature/scripts', 'eggs/WALRET/odd', 'scripts/WA.scp', False)):
            with self.subTest(name=name):
                entry, row = self.module(folder)[file], self.manifest['files'][name]
                data, original = (self.out / row['file']).read_bytes(), (TREE_ROOT / folder / file).read_bytes()
                # An LNZ at its padded length (the program reads the resource so; its padding is zeros), the rest as they are.
                self.assertEqual(data, original + bytes(entry['padded'] - entry['size']) if padded else original)
                self.assertEqual(row['resource'], {'size': entry['size'], 'sha256': entry['sha256']})
        # Every animation of the ODD set, ODD0 to ODD339 in order, each from the one library that holds it (102 in the
        # base library, 238 in the retail one), its record a part of the row.
        row, base, retail = self.manifest['files']['creature/animations'], self.module('common/base'), self.module('common/retail')
        entries = [base.get(f'animations/ODD{n}.bdt') or retail[f'animations/ODD{n}.bdt'] for n in range(340)]
        self.assertEqual(sum(f'animations/ODD{n}.bdt' in base for n in range(340)), 102)
        self.assertEqual(row['parts'], [{'size': entry['size'], 'sha256': entry['sha256']} for entry in entries])
        data = (self.out / row['file']).read_bytes()
        self.assertEqual(data, b''.join((TREE_ROOT / ('common/base' if f'animations/ODD{n}.bdt' in base else 'common/retail') / entry['file']).read_bytes() for n, entry in enumerate(entries)))
        self.assertEqual(len(data), 4845140)
        texture = next(row for row in self.index['files'] if row.get('tree') == 'textures/HAIR10.jxl')
        self.assertEqual(texture['install'], 'art/textures/HAIR10.BMP')
        self.assertEqual(self.manifest['files']['textures/HAIR10.bmp']['picture'], {'size': texture['size'], 'sha256': texture['sha256']})

    def test_the_creatures_that_hatch_and_the_cursors_as_the_tree_keeps_them(self):
        # The retail eggs whose creature the port draws (milestone 6), each with the textures its [Texture List] names.
        self.assertEqual(self.manifest['hatchable'], [{'code': 'QP', 'name': 'Quadrapus', 'textures': ['BLUPURP']},
                                                      {'code': 'AN', 'name': 'Zott', 'textures': ['TERRY_CL', 'ANT6', 'ANT7', 'ANT4']},
                                                      {'code': 'WA', 'name': 'Walret', 'textures': ['HAIR10']},
                                                      {'code': 'AE', 'name': 'Modvark', 'textures': ['TERRY_CL', 'ELFANT10', 'LEOPARD']},
                                                      {'code': 'LP', 'name': 'Lips', 'textures': ['HAIR10', 'TERRY_CL', 'BLUPURP']}])
        eggs = {row['code']: row['egg'] for row in self.index['creatures']}
        for creature in self.manifest['hatchable']:
            code = creature['code']
            for name, file, padded in ((f'creatures/{code}/lnz', f'lnz/{code}.lnz', True), (f'creatures/{code}/scripts', f'scripts/{code}.scp', False)):
                with self.subTest(name=name):
                    entry, row = self.module(f'{eggs[code]}/odd')[file], self.manifest['files'][name]
                    data, original = (self.out / row['file']).read_bytes(), (TREE_ROOT / f'{eggs[code]}/odd' / file).read_bytes()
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


if __name__ == '__main__':
    unittest.main()
