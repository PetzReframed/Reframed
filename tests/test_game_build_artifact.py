import hashlib
import io
import json
from pathlib import Path
import tempfile
import subprocess
import unittest
import zipfile
from tools.build_game_artifact import allowed, package, committed_files

class GameBuildArtifactTests(unittest.TestCase):
    def files(self):
        return {name: b'fixture' for name in ['petz/server.py', 'petz/changelog.py', 'web/native-application-page.js',
                'web/native-wasm-kernels.wasm', 'web/native-wasm-kernels-scalar.wasm',
                'web/content/ui-en.json', 'web/content/changelog/2026-11-16.json', 'web/vendor/fflate.js', 'web/vendor/fflate.LICENSE',
                'web/browser-picture-keep-worker.js', 'web/vendor/jxl_dec.wasm', 'web/vendor/jxl_enc.wasm',
                'web/vendor/jxl.LICENSE', 'web/vendor/jxl-third-party.LICENSE', 'web/content/images/petz5-reframed-logo.jxl',
                'deploy/server.py', 'deploy/healthcheck.py', 'deploy/compression.py', 'deploy/web_releases.py',
                'tools/build_web_release.mjs', 'tools/prepare_http_compression.py', 'tools/http_brotli.mjs', 'tools/verify-native-wasm.cjs',
                'package.json', 'package-lock.json', '.env.example', 'Dockerfile', 'compose.yaml']}

    def test_deterministic_asset_free_archive_and_exact_contract(self):
        files = self.files()
        for name in ['build/assets/source/Resource/Dogz/Pig.dog', 'build/assets/native-application/data.bin',
                     'local/private.pet', '.env', '.env.production', '.env.example.local',
                     'web/.secret.json', 'web/photo.png', 'tests/private.pet',
                     # JPEG XL ships only as an Intro page picture: web/content/images/<name>.jxl
                     'web/photo.jxl', 'web/content/photo.jxl', 'web/content/images/sub/photo.jxl', 'web/content/images/photo.png',
                     'web/content/images/.hidden.jxl', 'branding/petz5-reframed-logo.jxl', 'assets/rooms/Kitchen/bitmaps/KITCHEN.jxl',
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
            with zipfile.ZipFile(io.BytesIO(data)) as z:
                self.assertEqual(set(z.namelist()), set(self.files())|{'engine-files.json'})
                for row in json.loads(z.read('engine-files.json'))['files']:
                    self.assertEqual(hashlib.sha256(z.read(row['path'])).hexdigest(), row['sha256'])

    def test_bad_source_or_missing_required_code_is_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            for files, commit in [({}, 'a'*40), (self.files(), '../main')]:
                with self.assertRaises(ValueError): package(files, commit, Path(tmp)/'out')
        for path in ['../web/a.js', '/web/a.js', 'web/../secret.js', 'web\\a.js', 'C:/web/a.js']:
            self.assertFalse(allowed(path))

    def test_each_deployment_entrypoint_is_required_before_output_creation(self):
        for name in ['deploy/server.py', 'deploy/healthcheck.py', 'deploy/compression.py',
                     'deploy/web_releases.py', 'tools/build_web_release.mjs',
                     'tools/prepare_http_compression.py', 'tools/http_brotli.mjs', 'tools/verify-native-wasm.cjs',
                     'package.json', 'package-lock.json', 'web/browser-picture-keep-worker.js', 'web/vendor/jxl_dec.wasm',
                     'web/vendor/jxl_enc.wasm', 'web/vendor/jxl.LICENSE', 'web/vendor/jxl-third-party.LICENSE',
                     'petz/changelog.py']:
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

    def test_committed_blobs_ignore_dirty_worktree_and_exclude_original_assets(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            def git(*args):
                return subprocess.check_output(['git', *args], cwd=root, stderr=subprocess.PIPE)
            git('init', '-q')
            git('config', 'user.email', 'fixture@example.invalid')
            git('config', 'user.name', 'Fixture')
            git('config', 'core.autocrlf', 'false')
            files = self.files() | {'build/assets/source/original.dog': b'private'}
            for name, data in files.items():
                p = root/name
                p.parent.mkdir(parents=True, exist_ok=True)
                p.write_bytes(data)
            git('add', '.')
            git('commit', '-qm', 'fixture')
            commit = git('rev-parse', 'HEAD').decode().strip()
            (root/'web/native-application-page.js').write_bytes(b'dirty code')
            self.assertEqual(committed_files(root, commit), self.files())

if __name__ == '__main__': unittest.main()
