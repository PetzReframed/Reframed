import hashlib
import io
import json
import os
from pathlib import Path
import tempfile
import subprocess
import unittest
from unittest.mock import patch
import zipfile
from tools.shared.build_game_artifact import allowed, package, committed_files, MOD_VALIDATOR_FILES

class GameBuildArtifactTests(unittest.TestCase):
    def files(self):
        return {name: b'fixture' for name in [*MOD_VALIDATOR_FILES, 'server/shared/server.py', 'server/shared/changelog.py', 'web/petz/native-application-page.js',
                'web/petz/native-wasm-kernels.wasm', 'web/petz/native-wasm-kernels-scalar.wasm',
                'web/content/ui-en.json', 'web/content/changelog/2026-11-16.json', 'web/vendor/fflate.js', 'web/vendor/fflate.LICENSE',
                'web/shared/browser-picture-keep-worker.js', 'web/vendor/jxl_dec.wasm', 'web/vendor/jxl_enc.wasm',
                'web/vendor/jxl.LICENSE', 'web/vendor/jxl-third-party.LICENSE', 'web/content/images/petz5-reframed-logo.jxl',
                'deploy/server.py', 'deploy/healthcheck.py', 'deploy/compression.py', 'deploy/web_releases.py',
                'tools/shared/build_web_release.mjs', 'tools/shared/prepare_http_compression.py', 'tools/shared/http_brotli.mjs', 'tools/petz/verify-native-wasm.cjs',
                'package.json', 'package-lock.json', '.env.example', 'Dockerfile', 'compose.yaml']}

    def test_deterministic_asset_free_archive_and_exact_contract(self):
        files = self.files()
        for name in ['build/resources/petz/source/Resource/Dogz/Pig.dog', 'build/resources/petz/native-application/data.bin',
                     'local/private.pet', '.env', '.env.production', '.env.example.local',
                     'web/.secret.json', 'web/photo.png', 'tests/private.pet',
                     # JPEG XL ships only as an Intro page picture: web/content/images/<name>.jxl
                     'web/photo.jxl', 'web/content/photo.jxl', 'web/content/images/sub/photo.jxl', 'web/content/images/photo.png',
                     'web/content/images/.hidden.jxl', 'resources/shared/branding/petz5-reframed-logo.jxl', 'resources/petz/rooms/Kitchen/bitmaps/KITCHEN.jxl',
                     'compose.https.yaml', 'deploy/Dockerfile.gateway', 'deploy/Caddyfile']:
            files[name] = b'MUST NOT SHIP'
            self.assertFalse(allowed(name))
        with tempfile.TemporaryDirectory() as tmp:
            first, second = Path(tmp)/'a', Path(tmp)/'b'
            a = package(files, 'a'*40, first)
            self.assertEqual(a, package(dict(reversed(list(files.items()))), 'a'*40, second))
            data = (first/'petz5reframed-engine.zip').read_bytes()
            self.assertEqual(data, (second/'petz5reframed-engine.zip').read_bytes())
            self.assertEqual(a['artifacts'][0]['sha256'], hashlib.sha256(data).hexdigest())
            self.assertEqual(a['artifacts'][0]['bytes'], len(data))
            self.assertEqual(a['supportedAssetTypes'], [])
            self.assertFalse((first/'game-breed-validator-contract.json').exists())
            with zipfile.ZipFile(io.BytesIO(data)) as z:
                self.assertEqual(set(z.namelist()), set(self.files())|{'engine-files.json'})
                for row in json.loads(z.read('engine-files.json'))['files']:
                    self.assertEqual(hashlib.sha256(z.read(row['path'])).hexdigest(), row['sha256'])

    def test_extracted_validator_uses_real_adapters_and_the_artifact_engine_identity(self):
        root = Path(__file__).resolve().parents[2]
        files = self.files() | {name: (root/name).read_bytes() for name in MOD_VALIDATOR_FILES | {'package.json'}}
        commit = '2' * 40
        with tempfile.TemporaryDirectory() as tmp:
            out, extracted, sample = Path(tmp)/'artifact', Path(tmp)/'engine', Path(tmp)/'sample.petzmod'
            old = package(files, commit, out)
            contract = json.loads((out/'game-validator-contract.json').read_text())
            self.assertEqual(contract['artifact'], old['artifacts'][0])
            self.assertEqual(contract['engineVersion'], 'git-'+commit)
            with zipfile.ZipFile(out/contract['artifact']['path']) as archive:
                archive.extractall(extracted)
            generate = """
                import {writeFile} from 'node:fs/promises';
                import {buildPack,buildArchive,skinBmp,tone} from './tests/petz/mod-pack-fixture.mjs';
                import {fullEditorPlayscene} from './tests/petz/playscene-fixture.mjs';
                const [file,engine,kind]=process.argv.slice(1),room='assets/playscenes/garden.env';
                const pack=await buildPack({engine,files:{'assets/music/rain.wav':tone(.02),'assets/skins/day.bmp':skinBmp(),
                  [room]:kind==='bad'?Uint8Array.of(1,2,3):fullEditorPlayscene({name:'garden'}),'notices/LICENSE.txt':new TextEncoder().encode('MIT')},
                  rows:{[room]:{type:'playscenes'}},edit:m=>{m.notices=['notices/LICENSE.txt'];}});
                const archive=await buildArchive(pack);await writeFile(file,archive.bytes);
                console.log(pack.manifestSha256);
            """
            for engine, kind, error in [('git-'+commit, 'ok', None), ('git-'+commit, 'bad', 'invalid-playscene'),
                                        ('git-'+'3'*40, 'ok', 'engine-mismatch')]:
                manifest_hash = subprocess.check_output(['node', '--input-type=module', '-e', generate, str(sample), engine, kind], cwd=root, text=True).strip()
                check = subprocess.run(['node', str(extracted/contract['entrypoint']), str(sample)], cwd=tmp, capture_output=True, text=True)
                self.assertEqual(check.returncode, 1 if error else 0, check.stderr+check.stdout)
                result = json.loads(check.stdout)
                if error:
                    self.assertEqual(result, {'resultVersion': 1, 'valid': False, 'code': error})
                else:
                    self.assertEqual(result, {'resultVersion': 1, 'valid': True, 'id': 'author.pack', 'version': '1.0.0',
                        'engineVersion': engine, 'assetTypes': contract['validatedAssetTypes'], 'manifestSha256': manifest_hash,
                        'archiveSha256': hashlib.sha256(sample.read_bytes()).hexdigest(), 'archiveBytes': sample.stat().st_size})

    def test_minimal_validator_artifact_can_inspect_breed_bytes_without_game_assets(self):
        root = Path(__file__).resolve().parents[2]
        files = self.files() | {name: (root/name).read_bytes() for name in MOD_VALIDATOR_FILES | {'package.json'}}
        with tempfile.TemporaryDirectory() as tmp:
            out, extracted = Path(tmp)/'artifact', Path(tmp)/'engine'
            package(files, '2'*40, out)
            contract = json.loads((out/'game-validator-contract.json').read_text())
            self.assertNotIn('breeds', contract['validatedAssetTypes'])
            with zipfile.ZipFile(out/contract['artifact']['path']) as archive:
                archive.extractall(extracted)
            subprocess.run(['node', '--input-type=module', '-e', """
                import assert from 'node:assert/strict';
                import {inspectCustomBreedFile, CustomBreedError} from './web/petz/custom-breed-file.js';
                assert.throws(() => inspectCustomBreedFile('Sample.cat', new Uint8Array(512)),
                    e => e instanceof CustomBreedError && e.code === 'module');
            """], cwd=extracted, check=True)

    def test_opt_in_validator_binds_real_poodle_identity_to_package_and_member(self):
        from tests.petz.check_browser_packed_breed import DOG, package as breed_package
        root = Path(__file__).resolve().parents[2]
        original = Path(os.environ.get('PETZ_GAME_DIR', root/'build/resources/petz/source'))/'Resource/Dogz/Poodle.dog'
        if not original.is_file():
            self.skipTest('Requires original Poodle.dog')
        sha = lambda data: hashlib.sha256(data).hexdigest()
        self.assertEqual(sha(original.read_bytes()), DOG.source_sha)
        files = self.files() | {name: (root/name).read_bytes() for name in MOD_VALIDATOR_FILES | {'package.json'}}
        with tempfile.TemporaryDirectory() as tmp:
            temp = Path(tmp)
            out, extracted, candidate = temp/'artifact', temp/'engine', temp/'dog.petzmod'
            original_contract = package(files, '3'*40, out, with_breed_validator=True)
            v1 = json.loads((out/'game-validator-contract.json').read_bytes())
            v2 = json.loads((out/'game-breed-validator-contract.json').read_bytes())
            self.assertEqual(v1['validatedAssetTypes'], ['music', 'playscenes', 'skins'])
            self.assertEqual(v2['validatedAssetTypes'], ['breeds', 'music', 'playscenes', 'skins'])
            self.assertEqual(v2['artifact'], original_contract['artifacts'][0])
            self.assertEqual((v2['validatorContractVersion'], v2['output'], v2['arguments']), (2, 'json-result-v2', ['--allow-breeds']))
            with zipfile.ZipFile(out/v2['artifact']['path']) as archive:
                archive.extractall(extracted)
            subprocess.run(['node', root/'tests/petz/custom-breed-fixture.mjs', original, temp/DOG.file,
                            DOG.name, str(DOG.number)], check=True, timeout=30)
            breed = (temp/DOG.file).read_bytes()
            raw = breed_package(breed, DOG)
            candidate.write_bytes(raw)
            def validate(args, status):
                r = subprocess.run(['node', extracted/v2['entrypoint'], *args, candidate], cwd=extracted,
                                   text=True, capture_output=True, timeout=30)
                self.assertEqual(r.returncode, status, r.stderr+r.stdout)
                return json.loads(r.stdout)
            self.assertEqual(validate([], 1), {'resultVersion': 1, 'valid': False, 'code': 'unsupported-type'})
            member = 'assets/breeds/Dexdog.dog'
            with zipfile.ZipFile(candidate) as archive:
                manifest_hash = sha(archive.read('manifest.json'))
            self.assertEqual(validate(v2['arguments'], 0), {
                'resultVersion': 2, 'valid': True, 'id': DOG.pack_id, 'version': '1.0.0',
                'engineVersion': 'git-'+'3'*40, 'assetTypes': ['breeds'], 'archiveBytes': len(raw),
                'archiveSha256': sha(raw), 'manifestSha256': manifest_hash,
                'breedIdentities': [{'path': member, 'sha256': sha(breed), 'id': 21002, 'listedName': 'Dexdog',
                                    'fileName': 'Dexdog.dog', 'species': 'dog'}]})
            # Keep the ZIP and CRC valid but invalidate the declared member digest.
            with zipfile.ZipFile(io.BytesIO(raw)) as source, zipfile.ZipFile(candidate, 'w') as damaged:
                for name in source.namelist():
                    data = source.read(name)
                    damaged.writestr(name, data[:-1]+bytes([data[-1]^1]) if name==member else data)
            self.assertEqual(validate(v2['arguments'], 1), {'resultVersion': 2, 'valid': False, 'code': 'file-hash'})

    def test_bad_source_or_missing_required_code_is_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            for files, commit in [({}, 'a'*40), (self.files(), '../main')]:
                with self.assertRaises(ValueError): package(files, commit, Path(tmp)/'out')
        for path in ['../../web/a.js', '/web/a.js', 'web/../secret.js', 'web\\a.js', 'C:/web/a.js']:
            self.assertFalse(allowed(path))

    def test_each_deployment_entrypoint_is_required_before_output_creation(self):
        for name in ['deploy/server.py', 'deploy/healthcheck.py', 'deploy/compression.py',
                     'deploy/web_releases.py', 'tools/shared/build_web_release.mjs',
                     'tools/shared/prepare_http_compression.py', 'tools/shared/http_brotli.mjs', 'tools/petz/verify-native-wasm.cjs',
                     'package.json', 'package-lock.json', 'web/shared/browser-picture-keep-worker.js', 'web/vendor/jxl_dec.wasm',
                     'web/vendor/jxl_enc.wasm', 'web/vendor/jxl.LICENSE', 'web/vendor/jxl-third-party.LICENSE',
                     'server/shared/changelog.py']:
            with self.subTest(missing=name), tempfile.TemporaryDirectory() as tmp:
                files = self.files()
                del files[name]
                out = Path(tmp)/'out'
                with self.assertRaisesRegex(ValueError, name.replace('.', r'\.')):
                    package(files, 'a'*40, out)
                self.assertFalse(out.exists())

    def test_dated_changelog_is_required_before_output_creation(self):
        files = self.files()
        del files['web/content/changelog/2026-11-16.json']
        files['web/content/changelog.json'] = b'old aggregate must not satisfy the contract'
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp)/'out'
            with self.assertRaisesRegex(ValueError, 'changelog/YYYY-MM-DD'):
                package(files, 'a'*40, out)
            self.assertFalse(out.exists())
            files['web/content/changelog/2026-11-16-pr-0.json'] = b'invalid pr number'
            with self.assertRaisesRegex(ValueError, 'changelog/YYYY-MM-DD'):
                package(files, 'a'*40, out)
            self.assertFalse(out.exists())
            del files['web/content/changelog/2026-11-16-pr-0.json']
            files['web/content/changelog/2026-11-16-pr-167.json'] = b'fixture'
            contract = package(files, 'a'*40, out)
            self.assertEqual(contract['contractVersion'], 1)

    def test_committed_blobs_ignore_dirty_worktree_and_exclude_original_assets(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            def git(*args):
                return subprocess.check_output(['git', *args], cwd=root, stderr=subprocess.PIPE)
            git('init', '-q')
            git('config', 'user.email', 'fixture@example.invalid')
            git('config', 'user.name', 'Fixture')
            git('config', 'core.autocrlf', 'false')
            engine = self.files() | {'web/shared/one.js': b'// one', 'web/shared/copy.js': b'// one',
                                     'server/shared/empty.py': b''}
            files = engine | {'resources/petz/source/original.dog': b'private', 'tests/unused.py': b'test'}
            for name, data in files.items():
                p = root/name
                p.parent.mkdir(parents=True, exist_ok=True)
                p.write_bytes(data)
            git('add', '.')
            git('commit', '-qm', 'fixture')
            commit = git('rev-parse', 'HEAD').decode().strip()
            (root/'web/petz/native-application-page.js').write_bytes(b'dirty code')
            with patch('subprocess.check_output', wraps=subprocess.check_output) as calls:
                self.assertEqual(committed_files(root, commit), engine)
            listing, batch = calls.call_args_list
            # Exercise the actual Git path filters, including the two root dotfiles.
            listed = subprocess.check_output(listing.args[0], cwd=root).split(b'\0')
            self.assertEqual({record.split(b'\t', 1)[1].decode() for record in listed if record}, set(engine))
            ids = batch.kwargs['input'].splitlines()
            self.assertEqual(len(ids), len(set(engine.values())))
            self.assertEqual(len(set(ids)), len(ids))

if __name__ == '__main__': unittest.main()
