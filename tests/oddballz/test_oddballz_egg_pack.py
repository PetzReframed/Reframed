import copy
from contextlib import redirect_stdout
from hashlib import sha256
import io
import json
from pathlib import Path
import shutil
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

from tools.oddballz.assets.egg_pack import egg_pack
from tools.oddballz.assets.tree import TreeError


class EggPackTest(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.base, self.installed, self.out = (self.root / p for p in ('base', 'installed', 'out'))
        self.base.mkdir()
        self.installed.mkdir()
        self.egg = {'code': 'JE', 'name': 'Jester', 'tray': 2, 'slot': 5}
        self.original = {'format': 'oddballz-bundle-v1', 'stageContents': 1, 'files': {},
                         'eggs': [], 'downloads': [self.egg], 'hatchable': [], 'playpens': ['PLAY']}
        for key in ['eggs/JE.flh', 'eggs/JE.flm', 'egg-tips/JE', 'cat-sounds/JE',
                    'egg-info/entries/JE/def', 'egg-info/entries/JE/tag']:
            self.original['files'][key] = self.blob(self.base, key.encode())
        self.full = copy.deepcopy(self.original)
        self.full['downloads'] = []
        self.full['eggs'] = [self.egg]
        self.full['hatchable'] = [{'code': 'JE', 'name': 'Jester', 'textures': ['HAPPY'],
                                   'textureOverrides': {'HAPPY': 'creatures/JE/textures/HAPPY'},
                                   'animationOverrides': {'header': 'creatures/JE/header', 'clips': {'10': 'creatures/JE/animations/10'}}}]
        del self.full['files']['egg-info/entries/JE/def']
        for key in ['creatures/JE/lnz', 'creatures/JE/scripts', 'creatures/JE/textures/HAPPY', 'creatures/JE/header',
                    'creatures/JE/animations/10', 'egg-info/entries/JE/tag']:
            self.full['files'][key] = self.blob(self.installed, ('installed ' + key).encode())
        self.write_manifests()

    @staticmethod
    def blob(directory, data):
        digest = sha256(data).hexdigest()
        name = digest + '.bin'
        (directory / name).write_bytes(data)
        return {'sha256': digest, 'size': len(data), 'file': name}

    def write_manifests(self):
        for directory, manifest in [(self.base, self.original), (self.installed, self.full)]:
            (directory / 'manifest.json').write_text(json.dumps(manifest), encoding='utf-8')

    def test_prepare_egg_pack_cli_preserves_served_bytes_and_original_download_order(self):
        from tools.oddballz.assets.__main__ import main
        existing = [{'code': code, 'tray': 2, 'slot': i, 'name': code} for i, code in enumerate(['PF', 'DA'], 1)]
        for manifest in (self.original, self.full):
            manifest['eggs'][:0] = existing
            manifest['hatchable'][:0] = [{'code': row['code'], 'name': row['name'], 'textures': []} for row in existing]
        self.write_manifests()
        calls = []

        def writer(tree, folder, *, include_food, install_egg):
            self.assertEqual(tree, self.root / 'tree')
            self.assertTrue(include_food)
            calls.append(list(install_egg))
            if install_egg == ['PF', 'DA', 'JE']:
                shutil.copytree(self.installed, folder)
                return self.full
            return self.original

        for i, base in enumerate((self.base, self.base / 'manifest.json')):
            with self.subTest(base=base):
                raw = json.dumps(self.original, indent=i+2).replace('\n', '\r\n').encode() + b'\r\n'
                (self.base / 'manifest.json').write_bytes(raw)
                out = self.root / f'prepared-{i}'
                argv = ['oddballz_assets', 'prepare-egg-pack', 'JE', '--base', str(base), '--out', str(out),
                        '--tree', str(self.root / 'tree')]
                with patch('sys.argv', argv), patch('tools.oddballz.assets.prepare_egg_pack.bundle', writer), redirect_stdout(io.StringIO()):
                    self.assertEqual(main(), 0)
                self.assertEqual(calls[-2:], [['PF', 'DA'], ['PF', 'DA', 'JE']])
                pack = json.loads((out / 'pack.json').read_bytes())
                self.assertEqual(pack['baseManifestSha256'], sha256(raw).hexdigest())
                self.assertEqual({p.name for p in out.iterdir()}, {'pack.json', *(row['file'] for row in pack['files'].values())})
                self.assertEqual((self.base / 'manifest.json').read_bytes(), raw)

    def test_prepare_egg_pack_rejects_divergent_and_unavailable_bases_before_output(self):
        from tools.oddballz.assets.prepare_egg_pack import prepare_egg_pack
        for case in ('non-egg setting', 'replaced info page', 'legacy', 'installed'):
            served = copy.deepcopy(self.original)
            if case == 'non-egg setting':
                served['playpens'] = ['OTHER']
            elif case == 'replaced info page':
                served['files']['egg-info/entries/JE/tag'] = self.original['files']['eggs/JE.flh']
            elif case == 'legacy':
                del served['stageContents']
            else:
                served['eggs'] = served.pop('downloads')
            (self.base / 'manifest.json').write_text(json.dumps(served), encoding='utf-8')
            with self.subTest(case=case), patch('tools.oddballz.assets.prepare_egg_pack.bundle', return_value=self.original) as writer:
                with self.assertRaises(TreeError):
                    prepare_egg_pack(self.root / 'tree', self.base, self.out, 'JE')
                self.assertEqual(writer.call_count, 1 if case in ('non-egg setting', 'replaced info page') else 0)
                self.assertFalse(self.out.exists())

    def test_overlay_matches_installed_manifest_and_reuses_base_blobs(self):
        pack = egg_pack(self.base, self.installed, self.out, 'JE')
        self.assertEqual(json.loads((self.out / 'pack.json').read_bytes()), pack)
        self.assertEqual(pack['baseManifestSha256'], sha256((self.base / 'manifest.json').read_bytes()).hexdigest())
        restored = copy.deepcopy(self.original)
        restored['downloads'].remove(pack['egg'])
        restored['eggs'].append(pack['egg'])
        restored['hatchable'].append(pack['hatchable'])
        for key in pack['removedFiles']:
            del restored['files'][key]
        restored['files'].update(pack['files'])
        self.assertEqual(restored, self.full)
        self.assertEqual({path.name for path in self.out.glob('*.bin')}, {r['file'] for r in pack['files'].values()})
        self.assertNotIn('eggs/JE.flh', pack['files'])
        for record in pack['files'].values():
            self.assertEqual(sha256((self.out / record['file']).read_bytes()).hexdigest(), record['sha256'])

    def test_a_packed_sound_travels_in_the_pack_as_its_package_with_its_wav_record(self):
        from tools.oddballz.assets.apply_egg_pack import apply_egg_pack
        wav = {'size': 4044, 'sha256': sha256(b'the WAV file').hexdigest()}
        row = {**self.blob(self.installed, b'PZSF sound package'), 'sound': wav, 'resource': wav,
               'source': {'module': 'eggs/JESTER/odd', 'type': 'WAV', 'name': 'JE_EGOT1', 'path': 'sounds/JE_EGOT1.wav'}}
        self.full['files']['cat-waves/JE/JE_EGOT1'] = row
        self.write_manifests()
        pack = egg_pack(self.base, self.installed, self.out, 'JE')
        self.assertEqual(pack['files']['cat-waves/JE/JE_EGOT1'], row)
        self.assertEqual((self.out / row['file']).read_bytes(), b'PZSF sound package')
        self.assertFalse((self.out / (wav['sha256'] + '.bin')).exists())
        target = self.root / 'expanded'
        self.assertEqual(apply_egg_pack(self.base, self.out, target)['files']['cat-waves/JE/JE_EGOT1'], row)
        self.assertEqual((target / row['file']).read_bytes(), b'PZSF sound package')

    def test_corrupt_or_missing_blob_does_not_publish(self):
        path = self.installed / self.full['files']['creatures/JE/scripts']['file']
        path.write_bytes(b'corrupt')
        for missing in [False, True]:
            if missing:
                path.unlink()
            with self.assertRaises(TreeError):
                egg_pack(self.base, self.installed, self.out, 'JE')
            self.assertFalse(self.out.exists())

    def test_pack_rejects_uninstallable_file_descriptors(self):
        original = copy.deepcopy(self.full)
        for case in ('invalid key', 'empty', 'oversized', 'conflicting alias'):
            with self.subTest(case=case):
                destination = self.root / case
                self.full = copy.deepcopy(original)
                files = self.full['files']
                key = 'creatures/JE/extra'
                if case == 'invalid key':
                    files[key + '!'] = files['creatures/JE/scripts']
                elif case == 'empty':
                    files[key] = self.blob(self.installed, b'')
                else:
                    files[key] = dict(files['creatures/JE/scripts'])
                    files[key]['size'] = 16 * 1024 * 1024 + 1 if case == 'oversized' else 1
                self.write_manifests()
                with self.assertRaisesRegex(TreeError, 'Oddballz'):
                    egg_pack(self.base, self.installed, destination, 'JE')
                self.assertFalse(destination.exists())

    def test_pack_rejects_symlinked_source_even_when_bytes_match(self):
        row = self.full['files']['creatures/JE/scripts']
        path = self.installed / row['file']
        outside = self.root / 'outside.bin'
        path.rename(outside)
        try:
            path.symlink_to(outside)
        except OSError as exc:
            self.skipTest(f'Symlinks unavailable: {exc}')
        with self.assertRaisesRegex(TreeError, 'symlink'):
            egg_pack(self.base, self.installed, self.out, 'JE')
        self.assertFalse(self.out.exists())

    def test_unrelated_changes_and_missing_override_rejected(self):
        original = copy.deepcopy(self.full)
        for kind in ('metadata', 'foreign egg', 'missing clip', 'slot', 'unrelated resource'):
            with self.subTest(kind=kind):
                self.full = copy.deepcopy(original)
                if kind == 'metadata':
                    self.full['playpens'] = []
                elif kind == 'foreign egg':
                    self.full['eggs'].append({'code': 'PF'})
                elif kind == 'missing clip':
                    del self.full['files']['creatures/JE/animations/10']
                elif kind == 'slot':
                    self.full['eggs'][0]['slot'] = 6
                else:
                    self.full['files']['creatures/PF/scripts'] = self.full['files']['creatures/JE/scripts']
                self.write_manifests()
                with self.assertRaises(TreeError):
                    egg_pack(self.base, self.installed, self.out, 'JE')
                self.assertFalse(self.out.exists())

    def test_apply_publishes_a_complete_bundle_and_preserves_both_inputs(self):
        from tools.oddballz.assets.apply_egg_pack import apply_egg_pack
        pack = egg_pack(self.base, self.installed, self.out, 'JE')
        target = self.root / 'expanded'
        self.assertEqual(apply_egg_pack(self.base, self.out, target), self.full)
        self.assertEqual(json.loads((target / 'manifest.json').read_bytes()), self.full)
        blobs = {row['file'] for row in self.full['files'].values()}
        self.assertEqual({p.name for p in target.iterdir()}, {'manifest.json', *blobs})
        for row in self.full['files'].values():
            self.assertEqual(sha256((target / row['file']).read_bytes()).hexdigest(), row['sha256'])
        with self.assertRaisesRegex(TreeError, 'already exists'):
            apply_egg_pack(self.base, self.out, target)
        self.assertEqual(json.loads((self.base / 'manifest.json').read_bytes()), self.original)
        self.assertEqual(json.loads((self.out / 'pack.json').read_bytes()), pack)

    def prepare_independent_packs(self):
        grinnz = {'code': 'GZ', 'name': 'Grinnz', 'tray': 2, 'slot': 1}
        self.original['downloads'].append(grinnz)
        for name in ['eggs/GZ.flh', 'eggs/GZ.flm', 'egg-tips/GZ', 'cat-sounds/GZ']:
            row = self.blob(self.base, name.encode())
            self.original['files'][name] = self.full['files'][name] = row
        self.full['downloads'] = [grinnz]
        shared = 'transforms/base/COW'
        self.full['files'][shared] = self.blob(self.installed, b'shared transformation')
        self.write_manifests()
        egg_pack(self.base, self.installed, self.out, 'JE')

        added = copy.deepcopy(self.original)
        added.update(eggs=[grinnz], downloads=[self.egg], hatchable=[{'code': 'GZ', 'name': 'Grinnz', 'textures': []}])
        added['files'][shared] = self.full['files'][shared]
        for name in ['creatures/GZ/lnz', 'creatures/GZ/scripts']:
            added['files'][name] = self.blob(self.installed, name.encode())
        (self.installed / 'manifest.json').write_text(json.dumps(added), encoding='utf-8')
        gz_pack = self.root / 'gz-pack'
        egg_pack(self.base, self.installed, gz_pack, 'GZ')
        return gz_pack, shared, added['files'][shared]['file']

    def test_install_two_independent_egg_packs_from_one_base(self):
        from tools.oddballz.assets.apply_egg_pack import apply_egg_pack
        gz_pack, _, _ = self.prepare_independent_packs()
        for codes, packs in [(['JE', 'GZ'], [self.out, gz_pack]), (['GZ', 'JE'], [gz_pack, self.out])]:
            target = self.root / '-'.join(codes)
            if codes[0] == 'JE':
                from tools.oddballz.assets.__main__ import main
                argv = ['oddballz_assets', 'apply-egg-pack', '--base', str(self.base), '--pack', str(packs[0]),
                        '--pack', str(packs[1]), '--out', str(target)]
                with patch('sys.argv', argv), redirect_stdout(io.StringIO()) as output:
                    self.assertEqual(main(), 0)
                self.assertIn('2 eggs', output.getvalue())
                result = json.loads((target / 'manifest.json').read_bytes())
            else:
                result = apply_egg_pack(self.base, packs, target)
            self.assertEqual([row['code'] for row in result['eggs']], codes)
            self.assertEqual([row['code'] for row in result['hatchable']], codes)
            self.assertEqual(result['downloads'], [])
            self.assertNotIn('egg-info/entries/JE/def', result['files'])
            self.assertIn('creatures/JE/scripts', result['files'])
            self.assertIn('creatures/GZ/scripts', result['files'])
            self.assertEqual(json.loads((target / 'manifest.json').read_bytes()), result)
            for row in result['files'].values():
                self.assertEqual(sha256((target / row['file']).read_bytes()).hexdigest(), row['sha256'])

    def test_combined_packs_reject_incompatible_or_damaged_inputs_before_publication(self):
        from tools.oddballz.assets.apply_egg_pack import apply_egg_pack
        gz_pack, shared, shared_file = self.prepare_independent_packs()
        target = self.root / 'invalid'
        with self.assertRaisesRegex(TreeError, 'occupied slot|already installed'):
            apply_egg_pack(self.base, [self.out, self.out], target)
        self.assertFalse(target.exists())
        # A shared file must verify in both supplied packs, in either order.
        (gz_pack / shared_file).write_bytes(b'broken')
        for packs in ([self.out, gz_pack], [gz_pack, self.out]):
            with self.assertRaisesRegex(TreeError, 'Incorrect prepared bytes'):
                apply_egg_pack(self.base, packs, target)
            self.assertFalse(target.exists())
        delta_path = gz_pack / 'pack.json'
        delta = json.loads(delta_path.read_bytes())
        (gz_pack / shared_file).write_bytes(b'shared transformation')
        delta_path.write_text(json.dumps({**delta, 'baseManifestSha256': '0' * 64}), encoding='utf-8')
        with self.assertRaisesRegex(TreeError, 'base manifest fingerprint'):
            apply_egg_pack(self.base, [self.out, gz_pack], target)
        self.assertFalse(target.exists())
        delta['files'][shared] = self.blob(gz_pack, b'conflicting transformation')
        delta_path.write_text(json.dumps(delta), encoding='utf-8')
        with self.assertRaisesRegex(TreeError, 'conflicting|Conflicting'):
            apply_egg_pack(self.base, [self.out, gz_pack], target)
        self.assertFalse(target.exists())

    def test_apply_does_not_publish_a_damaged_resource_or_a_mismatched_base(self):
        from tools.oddballz.assets.apply_egg_pack import apply_egg_pack
        egg_pack(self.base, self.installed, self.out, 'JE')
        target = self.root / 'expanded'
        for path in [self.base / self.original['files']['cat-sounds/JE']['file'],
                     self.out / self.full['files']['creatures/JE/scripts']['file'],
                     self.base / 'manifest.json']:
            with self.subTest(path=path):
                original = path.read_bytes()
                path.write_bytes(original + b' ' if path.suffix == '.json' else bytes(len(original)))
                with self.assertRaises(TreeError):
                    apply_egg_pack(self.base, self.out, target)
                self.assertFalse(target.exists())
                path.write_bytes(original)
