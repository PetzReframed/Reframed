"""Build-input contracts and the real asset-free web/gzip pipeline; no Docker claim."""
import gzip
import json
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import unittest

from deploy.compression import CompressionIndex
from deploy.web_releases import WebReleases
from tools.prepare_http_compression import prepare
from tools.build_game_artifact import allowed

ROOT = Path(__file__).resolve().parents[1]


class ImageInputsTests(unittest.TestCase):
    def test_default_image_includes_prepared_assets_and_ci_runtime_does_not(self):
        stages = {}; current = None
        for line in (ROOT / 'Dockerfile').read_text().splitlines():
            match = re.match(r'FROM (\S+) AS (\S+)', line)
            if match:
                parent, current = match.groups(); stages[current] = {parent}
            copy = re.search(r'--from=([^ ]+)', line)
            if copy: stages[current].add(copy[1])
        def dependencies(name):
            found = set(); pending = [name]
            while pending:
                item = pending.pop()
                if item in found: continue
                found.add(item); pending.extend(stages.get(item, ()))
            return found
        self.assertEqual(current, 'default')
        self.assertTrue({'ready', 'runtime_assets', 'web-build', 'web-compression', 'runtime'} <= dependencies('default'))
        self.assertNotIn('runtime_assets', dependencies('runtime'))

    def test_main_workflow_delegates_only_checked_trusted_publication(self):
        workflow = (ROOT / '.github/workflows/game-build.yml').read_text()
        source, publish = workflow.split('\n  publish:', 1)
        self.assertRegex(source, r'docker build\b[^\n]*--target\s+runtime\b')
        self.assertRegex(publish, r'needs:\s*source\b')
        self.assertIn("github.event_name != 'pull_request'", publish)
        self.assertIn('github.event.repository.default_branch', publish)
        self.assertIn('refs/tags/v', publish)
        self.assertIn('uses: ./.github/workflows/game-container.yml', publish)
        self.assertRegex(publish, r'packages:\s*write\b')
        self.assertRegex(publish, r'secrets:\s*inherit\b')
        self.assertNotIn('docker push', workflow)
        self.assertFalse((ROOT / '.github/workflows/game-prepared-private.yml').exists())

    def test_production_workflow_exports_and_checks_before_publishing(self):
        workflow = (ROOT / '.github/workflows/game-container.yml').read_text()
        self.assertIn('workflow_call:', workflow)
        self.assertRegex(workflow, r'runs-on:\s*ubuntu-24\.04\b')
        self.assertNotIn('self-hosted', workflow)
        self.assertNotIn('environment: original-assets-validation', workflow)
        self.assertIn('APPROVED_ASSETS: ${{ github.workspace }}/assets', workflow)
        self.assertNotIn('vars.PETZ_APPROVED_ASSETS_DIR', workflow)
        checkout = re.search(r'sparse-checkout:\s*\|\n((?:[ ]{12}[^\n]*\n)+)', workflow)
        self.assertIsNotNone(checkout)
        self.assertIn('assets', checkout.group(1).split())
        self.assertNotIn('PETZ_PREPARED_IMAGE', workflow)
        self.assertIn('ghcr.io/${GITHUB_REPOSITORY,,}', workflow)
        export = workflow.index('-m petz.runtime_assets')
        compress = workflow.index('-m tools.prepare_http_compression')
        build = workflow.index('docker buildx build')
        smoke = workflow.index('deploy/smoke.py')
        worker = workflow.index('--runtime worker')
        main = workflow.index('--runtime main')
        private = workflow.index('-m tools.require_private_image')
        push = workflow.index('docker push')
        self.assertLess(export, compress)
        self.assertLess(compress, build)
        for check in (smoke, worker, main):
            self.assertLess(build, check)
            self.assertLess(check, push)
        self.assertLess(private, push)
        build_command = workflow[build:smoke]
        self.assertRegex(build_command, r'--build-context\s+[\"\']?runtime_assets=')
        targets = re.findall(r'--target\s+(\S+)', build_command)
        self.assertTrue(all(target == 'default' for target in targets), targets)

    def test_compose_runs_one_app_with_embedded_assets_and_persistent_data(self):
        compose = (ROOT / 'compose.yaml').read_text()
        services = compose.split('services:\n', 1)[1]
        services = re.split(r'\n\S', services, maxsplit=1)[0]
        self.assertEqual(re.findall(r'^  ([\w-]+):', services, re.MULTILINE), ['app'])
        for name in ('compose.yaml', 'compose.local-data.yaml'):
            text = (ROOT / name).read_text()
            self.assertNotIn('/app/assets', text)
            self.assertNotIn('PETZ_ASSETS_DIR', text)
        self.assertIn('reports:/data', compose)
        self.assertIn('logs:/var/log/petz', compose)
        self.assertIn('127.0.0.1:', compose)

    def test_manual_smoke_builds_the_same_image_with_exported_assets(self):
        workflow = (ROOT / '.github/workflows/game-runtime-private.yml').read_text()
        self.assertIn('workflow_dispatch:', workflow)
        self.assertIn('environment: original-assets-validation', workflow)
        self.assertIn('self-hosted', workflow)
        export = workflow.index('-m petz.runtime_assets')
        compress = workflow.index('-m tools.prepare_http_compression')
        build = workflow.index('docker compose up --build')
        self.assertLess(export, compress)
        self.assertLess(compress, build)
        self.assertRegex(workflow, r'additional_contexts:\s*\n\s+runtime_assets:')
        self.assertNotRegex(workflow, r'target:\s*runtime\b')
        self.assertNotIn('/app/assets', workflow)
        self.assertNotIn('docker push', workflow)

    def test_build_context_and_archive_include_every_explicit_local_copy(self):
        docker = (ROOT / 'Dockerfile').read_text()
        ignores = (ROOT / '.dockerignore').read_text().splitlines()
        for line in docker.splitlines():
            if not line.startswith('COPY ') or '--from=' in line: continue
            for source in line.split()[1:-1]:
                if source.endswith('/'): continue
                self.assertTrue((ROOT / source).is_file(), source)
                self.assertTrue(allowed(source), source)
                if source.startswith('tools/'):
                    self.assertIn('!' + source, ignores)
        runtime_copy = next(line for line in docker.splitlines() if line.startswith('COPY deploy/'))
        for module in ('deploy/compression.py', 'deploy/web_releases.py'):
            self.assertIn(module, runtime_copy)
        self.assertIn('"--release-cache-dir", "/data/engine-releases"', docker)

    @unittest.skipUnless(shutil.which('node'), 'Node is needed to exercise the actual web compiler')
    def test_final_compiled_release_and_recursive_gzip_validate_together(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp); web = root / 'web'; web.mkdir(); (web / 'vendor').mkdir()
            files = {'app.js': "import {value} from './shared.js';export {value};",
                     'browser-native-application-worker.js': "import {value} from './shared.js';export {value};",
                     'browser-voice-recognizer-worker.js': 'export const voice=1;',
                     'browser-voice-capture-worklet.js': 'export const worklet=1;',
                     'shared.js': 'export const value=' + json.dumps('asset-free compiled data ' * 300) + ';',
                     'style.css': 'body{color:black;}\n' * 300,
                     'index.html': '<link rel="stylesheet" href="/style.css"><script type="module" src="/app.js"></script>',
                     'vendor/fflate.js': 'export const codec=1;', 'vendor/fflate.LICENSE': 'fixture license'}
            for name, text in files.items(): (web / name).write_text(text)
            for name in ('native-wasm-kernels.wasm', 'native-wasm-kernels-scalar.wasm'):
                (web / name).write_bytes(b'\0asm\x01\0\0\0')
            release_root, gzip_root = root / 'web-release', root / 'web-compression'
            result = subprocess.run(['node', str(ROOT / 'tools/build_web_release.mjs'), '--web-root', str(web), '--out', str(release_root)],
                                    cwd=ROOT, text=True, capture_output=True, timeout=60)
            self.assertEqual(result.returncode, 0, result.stderr)
            releases = WebReleases(release_root)
            manifest = prepare(release_root, gzip_root, 'engine')
            index = CompressionIndex(release_root, gzip_root, 'engine')
            self.assertTrue(any(row['path'].startswith('releases/' + releases.current.identifier + '/') for row in manifest['entries']))
            self.assertFalse(any(row['path'].endswith('manifest.json') for row in manifest['entries']))
            for row in manifest['entries']:
                raw_path = release_root / row['path']; raw = raw_path.read_bytes()
                encoded = index.encoded_body(raw_path, raw)
                self.assertIsNotNone(encoded)
                self.assertEqual(gzip.decompress(encoded), raw)
            self.assertIn(('/releases/' + releases.current.identifier + '/app.js').encode(), releases.index)


if __name__ == '__main__': unittest.main()
