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
from tools.shared.prepare_http_compression import prepare
from tools.shared.build_game_artifact import allowed

ROOT = Path(__file__).resolve().parents[2]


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
        self.assertTrue({'ready', 'runtime_assets', 'web-build', 'web-compression', 'runtime', 'asset-brotli-check'} <= dependencies('default'))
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

    def test_private_image_checks_the_retail_oddballz_bundle_in_both_chooser_modes(self):
        workflow = (ROOT / '.github/workflows/game-container.yml').read_text()
        checkout = re.search(r'sparse-checkout:\s*\|\n((?:[ ]{12}[^\n]*\n)+)', workflow)[1].split()
        self.assertTrue({'resources/oddballz', 'server'} <= set(checkout))
        package = workflow.index('-m tools.oddballz.assets bundle --include-food')
        export = workflow.index('--oddballz-bundle "$READY_WORK/oddballz"')
        image = workflow.index('docker buildx build')
        enabled = workflow.index('--mode enabled --browser')
        disabled = workflow.index('--mode disabled')
        publish = workflow.index('docker push')
        self.assertLess(package, export)
        compress = workflow.index('--kind oddballz --root "$READY_WORK/context/assets/oddballz/bundle"')
        self.assertLess(export, compress)
        self.assertLess(compress, image)
        self.assertLess(image, enabled)
        self.assertLess(enabled, disabled)
        self.assertLess(disabled, publish)
        self.assertIn('PETZ_GAME_CHOOSER=true', workflow[image:enabled])
        self.assertNotIn('PETZ_GAME_CHOOSER=true', (ROOT / 'Dockerfile').read_text())
        # The same start in Firefox blocks publication too, while the chooser is still on; the bundle has every egg,
        # so neither the build nor the check names any.
        firefox = workflow.index('--mode enabled --browser --browser-name firefox')
        self.assertLess(enabled, firefox)
        self.assertLess(firefox, disabled)
        self.assertNotIn('--install-egg', workflow)
        self.assertNotIn('--expect-optional-eggs', workflow)

    def test_production_workflow_exports_and_checks_before_publishing(self):
        workflow = (ROOT / '.github/workflows/game-container.yml').read_text()
        self.assertIn('workflow_call:', workflow)
        self.assertRegex(workflow, r'runs-on:\s*ubuntu-24\.04\b')
        self.assertNotIn('self-hosted', workflow)
        self.assertNotIn('environment: original-assets-validation', workflow)
        self.assertIn('APPROVED_ASSETS: ${{ github.workspace }}/resources/petz', workflow)
        self.assertNotIn('vars.PETZ_APPROVED_ASSETS_DIR', workflow)
        checkout = re.search(r'sparse-checkout:\s*\|\n((?:[ ]{12}[^\n]*\n)+)', workflow)
        self.assertIsNotNone(checkout)
        # The Petz 5 tree keeps a few module files in resources/shared/ (tools/petz/assets/tree.py OUTSIDE); the build reads them.
        self.assertTrue({'resources/petz', 'resources/shared'} <= set(checkout.group(1).split()))
        self.assertNotIn('PETZ_PREPARED_IMAGE', workflow)
        self.assertIn('ghcr.io/${GITHUB_REPOSITORY,,}', workflow)
        # The committed named asset tree is built into the files the export reads (Petz5Reframed-Docs asset-layout.md).
        self.assertIn("(root/'index.json').is_file()", workflow)
        tree = workflow.index('-m tools.petz.assets build --out "$READY_WORK/built-assets"')
        self.assertIn('-m server.petz.runtime_assets --assets-dir "$READY_WORK/built-assets"', workflow)
        export = workflow.index('-m server.petz.runtime_assets')
        compress = workflow.index('-m tools.shared.prepare_http_compression')
        build = workflow.index('docker buildx build')
        smoke = workflow.index('deploy/smoke.py')
        worker = workflow.index('--runtime worker')
        main = workflow.index('--runtime main')
        private = workflow.index('-m tools.shared.require_private_image')
        push = workflow.index('docker push')
        self.assertLess(tree, export)
        self.assertLess(export, compress)
        self.assertLess(compress, build)
        # Published images carry brotli beside gzip for the bundle and the help packet; Node makes it. The voice
        # files a browser keeps are not in the image: the server offers them from its own folder (PETZ_VOICE_ENGINE_DIR).
        lines = [line for line in workflow[compress:build].splitlines() if '-m tools.shared.prepare_http_compression' in line]
        self.assertEqual([re.search(r'--kind (\S+)', line)[1] for line in lines], ['bundle', 'help', 'oddballz'])
        self.assertNotIn('resources/petz/voice', workflow)
        self.assertTrue(all(line.rstrip().endswith('--brotli node') for line in lines), lines)
        self.assertLess(workflow.index('actions/setup-node'), compress)
        for check in (smoke, worker, main):
            self.assertLess(build, check)
            self.assertLess(check, push)
        self.assertLess(private, push)
        build_command = workflow[build:smoke]
        self.assertIn('engine_commit=$(git rev-parse --verify HEAD^{commit})', workflow[:build])
        self.assertIn('--build-arg "PETZ_BUILD_COMMIT=$engine_commit"', build_command)
        self.assertIn('--label "org.opencontainers.image.revision=$engine_commit"', build_command)
        self.assertIn('ARG PETZ_BUILD_COMMIT\nRUN npm run build:web', (ROOT / 'Dockerfile').read_text())
        self.assertRegex(build_command, r'--build-context\s+[\"\']?runtime_assets=')
        targets = re.findall(r'--target\s+(\S+)', build_command)
        self.assertTrue(all(target == 'default' for target in targets), targets)

    def test_compose_runs_one_app_with_embedded_assets_and_persistent_data(self):
        compose = (ROOT / 'compose.yaml').read_text()
        services = compose.split('services:\n', 1)[1]
        services = re.split(r'\n\S', services, maxsplit=1)[0]
        self.assertEqual(re.findall(r'^  ([\w-]+):', services, re.MULTILINE), ['app'])
        self.assertNotIn('/app/assets', compose)
        self.assertNotIn('PETZ_ASSETS_DIR', compose)
        # Server data and logs live in host folders: bind mounts that must already exist.
        self.assertFalse((ROOT / 'compose.local-data.yaml').exists())
        lines = [line.strip() for line in compose.splitlines()]
        for source, target in (('${PETZ_DATA_DIR:-./data}', '/data'), ('${PETZ_LOGS_DIR:-./logs}', '/var/log/petz')):
            mount = ['- type: bind', 'source: ' + source, 'target: ' + target, 'bind:', 'create_host_path: false']
            start = lines.index(mount[1]) - 1
            self.assertEqual(lines[start:start + len(mount)], mount)
        self.assertNotIn('volumes:', [line for line in compose.splitlines() if not line.startswith(' ')])
        self.assertIn('127.0.0.1:', compose)

    def test_manual_smoke_builds_the_same_image_with_exported_assets(self):
        workflow = (ROOT / '.github/workflows/game-runtime-private.yml').read_text()
        self.assertIn('workflow_dispatch:', workflow)
        self.assertIn('environment: original-assets-validation', workflow)
        self.assertIn('self-hosted', workflow)
        # The Oddballz bundle takes its Photo window's pictures from the committed resources/shared/photo
        # (tools/oddballz/assets/bundle.py PHOTO_PICTURES), so both jobs that build it check that folder out; it
        # needs nothing of the Petz 5 tree.
        checkout = re.search(r'sparse-checkout:\s*\|\n((?:[ ]{12}[^\n]*\n)+)', workflow)[1].split()
        self.assertTrue({'resources/oddballz', 'resources/shared'} <= set(checkout), checkout)
        self.assertFalse([name for name in checkout if name.startswith('resources/petz')], checkout)
        # Both build it in the form that is refused without those pictures: the project's own tree, with its food owners.
        for name in ('game-runtime-private.yml', 'game-container.yml'):
            lines = [line for line in (ROOT / '.github/workflows' / name).read_text().splitlines() if '-m tools.oddballz.assets bundle' in line]
            self.assertEqual(len(lines), 1, name)
            self.assertRegex(lines[0], r'-m tools\.oddballz\.assets bundle --include-food --out "\$\w+(?:/oddballz)?"$', name)
        export = workflow.index('-m server.petz.runtime_assets')
        compress = workflow.index('-m tools.shared.prepare_http_compression')
        build = workflow.index('docker compose up --build')
        self.assertLess(export, compress)
        self.assertLess(compress, build)
        self.assertEqual(re.findall(r'-m tools.shared.prepare_http_compression --kind (\S+)', workflow), ['bundle', 'help', 'oddballz'])
        self.assertNotIn('resources/petz/voice', workflow)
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
        # Brotli: made and decoded back by Node in the web build and listed by the Python stage; Node decodes the
        # supplied bundle representations before the final image takes them; the help index is checked. No stage
        # reads voice files: the list of the ones a browser keeps comes with petz/ and Compose names their folder.
        self.assertIn('RUN node tools/shared/http_brotli.mjs --root /build/web-release --out /build/web-brotli', docker)
        self.assertIn('--kind engine --root /build/web-release --out /build/web-compression --brotli /build/web-brotli', docker)
        check = docker.split('AS asset-brotli-check', 1)[1].split('\nFROM ', 1)[0]
        for source, sidecars in (('native-application', ''), ('help', '/help'), ('oddballz/bundle', '/oddballz')):
            self.assertIn(f'--root /check/assets/{source} --out /check/http-compression{sidecars} --verify', check)
        self.assertNotIn('voice', docker)
        self.assertTrue((ROOT / 'server' / 'petz' / 'voice_engine_files.py').is_file() and allowed('server/petz/voice_engine_files.py'))
        self.assertIn('PETZ_VOICE_ENGINE_DIR: /data/voice', (ROOT / 'compose.yaml').read_text())
        self.assertIn('COPY --from=asset-brotli-check', docker.split('AS ready', 1)[1])
        self.assertIn("CompressionIndex(Path('/app/assets/help'), Path('/app/asset-compression/help'), 'help')", docker)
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
                     'index.html': '<link rel="stylesheet" href="/petz/style.css"><script type="module" src="/petz/app.js"></script>',
                     'vendor/fflate.js': 'export const codec=1;', 'vendor/fflate.LICENSE': 'fixture license',
                     # The picture keeper's worker and the JPEG XL codec files the compiler also takes (build_web_release.mjs).
                     'browser-picture-keep-worker.js': "import {value} from './shared.js';globalThis.pictureWorker=value;",
                     # The pose drawing worker, started by URL like the picture keeper's.
                     'browser-mod-archive-worker.js': 'export const modWorker=true;',
                     'browser-ballz-pose-worker.js': "import {value} from './shared.js';globalThis.poseWorker=value;",
                     'vendor/jxl.LICENSE': 'codec licence', 'vendor/jxl-third-party.LICENSE': 'codec notices',
                     # Oddballz, compiled into the same release (its page beside index.html as oddballz.html).
                     'oddballz/app.js': "import {value} from '../shared.js';export const made=()=>new Worker(new URL('./background-ticker-worker.js',import.meta.url));export {value};",
                     'oddballz/background-ticker-worker.js': 'self.onmessage=()=>self.postMessage(0);',
                     'oddballz/style.css': 'canvas{display:block;}\n' * 300,
                     'oddballz/index.html': '<link rel="stylesheet" href="/oddballz/style.css"><script type="module" src="/oddballz/app.js"></script>'}
            (web / 'oddballz').mkdir()
            for name, text in files.items(): (web / name).write_text(text)
            for name in ('native-wasm-kernels.wasm', 'native-wasm-kernels-scalar.wasm', 'vendor/jxl_dec.wasm', 'vendor/jxl_enc.wasm'):
                (web / name).write_bytes(b'\0asm\x01\0\0\0')
            release_root, gzip_root = root / 'web-release', root / 'web-compression'
            result = subprocess.run(['node', str(ROOT / 'tools/shared/build_web_release.mjs'), '--web-root', str(web), '--out', str(release_root)],
                                    cwd=ROOT, text=True, capture_output=True, timeout=60)
            self.assertEqual(result.returncode, 0, result.stderr)
            releases = WebReleases(release_root)
            # As the image build does: Node makes the brotli files, the Python stage lists them beside gzip.
            brotli_root = root / 'web-brotli'
            made = subprocess.run(['node', str(ROOT / 'tools/shared/http_brotli.mjs'), '--root', str(release_root), '--out', str(brotli_root)],
                                  cwd=ROOT, text=True, capture_output=True, timeout=120)
            self.assertEqual(made.returncode, 0, made.stderr)
            manifest = prepare(release_root, gzip_root, 'engine', brotli=brotli_root)
            index = CompressionIndex(release_root, gzip_root, 'engine')
            self.assertTrue(all('br' in row for row in manifest['entries']))
            checked = subprocess.run(['node', str(ROOT / 'tools/shared/http_brotli.mjs'), '--root', str(release_root), '--out', str(gzip_root), '--verify'],
                                     cwd=ROOT, text=True, capture_output=True, timeout=120)
            self.assertEqual(checked.returncode, 0, checked.stderr)
            self.assertIn(f"Verified {len(manifest['entries'])} brotli representations", checked.stdout)
            self.assertTrue(any(row['path'].startswith('releases/' + releases.current.identifier + '/') for row in manifest['entries']))
            self.assertFalse(any(row['path'].endswith('manifest.json') for row in manifest['entries']))
            for row in manifest['entries']:
                raw_path = release_root / row['path']; raw = raw_path.read_bytes()
                encoded = index.encoded_body(raw_path, raw)
                self.assertIsNotNone(encoded)
                self.assertEqual(gzip.decompress(encoded), raw)
            self.assertIn(('/releases/' + releases.current.identifier + '/app.js').encode(), releases.index)
            self.assertIn(('/releases/' + releases.current.identifier + '/oddballz-app.js').encode(), releases.oddballz_index)
            for name in ('oddballz-app.js', 'oddballz-style.css'):
                self.assertIn('releases/' + releases.current.identifier + '/' + name, [row['path'] for row in manifest['entries']])


if __name__ == '__main__': unittest.main()
