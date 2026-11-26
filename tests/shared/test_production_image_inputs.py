"""Build-input contracts and the real asset-free web/gzip pipeline; no Docker claim."""
import contextlib
import gzip
import io
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import unittest
from unittest import mock

from deploy.compression import CompressionIndex
from deploy.web_releases import WebReleases
from tools.shared import pr_image_scope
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

    def test_pull_requests_check_the_image_with_a_read_only_token_and_only_a_trusted_run_publishes(self):
        workflows = {path.name: path.read_text(encoding='utf-8') for path in sorted((ROOT / '.github/workflows').glob('*.yml'))}
        build, container = workflows['game-build.yml'], workflows['game-container.yml']
        job = lambda name: re.search(rf'^  {re.escape(name)}:\n((?:(?:    .*)?\n)+)', build, re.M)[1]
        condition = lambda block: ' '.join(re.search(r'^    if: >-\n((?:      .*\n)+)', block, re.M)[1].split())
        source, image, publish, gate, announce = (job(name) for name in ('source', 'image', 'publish', 'pr-gate', 'announce-changelog'))
        desktop = job('desktop-release')
        self.assertIn('permissions:\n      contents: write\n', desktop)
        self.assertEqual(build.count('contents: write'), 1)
        self.assertIn("needs: publish\n    if: needs.publish.result == 'success'", desktop)
        self.assertIn('image: ${{ needs.publish.outputs.published_image }}', desktop)
        self.assertIn('uses: ./.github/workflows/desktop-release.yml', desktop)
        # No workflow runs pull request content with the base repository's rights.
        for name, text in workflows.items():
            self.assertNotRegex(text, r'\bpull_request_target\b|^\s*workflow_run:', name)
            if name != 'game-container.yml':
                self.assertRegex(text, r'(?m)^permissions:\n  contents: read\n(?=\S)', name)
        # One job in all the workflows may write packages: the trusted caller.
        self.assertEqual([name for name, text in workflows.items() for _ in re.findall(r'packages:\s*write', text)], ['game-build.yml'])
        self.assertRegex(publish, r'packages:\s*write\b')
        # The called workflow asks for no rights and reads no secret: it has the calling job's token, never more.
        for word in ('permissions:', 'packages:', 'secrets.', 'concurrency:', 'upload-artifact'):
            self.assertNotIn(word, container)
        self.assertRegex(container, r'workflow_call:\n    inputs:\n      publish:\n(?:        .*\n)*?        type: boolean\n        default: false\n')
        # It decides again by itself, and every step that reaches the registry or the package API waits for that.
        decided = next(line.strip() for line in container.splitlines() if line.strip().startswith('PUBLISH:'))
        self.assertEqual(decided, "PUBLISH: ${{ inputs.publish && github.event_name != 'pull_request' && (github.ref == "
                         "format('refs/heads/{0}', github.event.repository.default_branch) || startsWith(github.ref, 'refs/tags/v')) }}")
        guarded = []
        for step in container.split('\n      - ')[1:]:
            writes = any(word in step for word in ('docker login', 'docker push', 'docker tag', 'require_private_image', 'PRODUCTION_IMAGE=', 'GHCR_TOKEN'))
            self.assertEqual("\n        if: env.PUBLISH == 'true'\n" in step, writes, step.splitlines()[0])
            guarded.append(writes)
        self.assertEqual(guarded.count(True), 2)
        # A pull request's caller: after the source checks, when the changed paths reach the image, without rights or secrets.
        self.assertRegex(image, r'needs:\s*source\b')
        self.assertIn('uses: ./.github/workflows/game-container.yml\n    with:\n      publish: false\n', image)
        self.assertIn('    permissions:\n      contents: read\n    uses:', image)
        for word in ('secrets', 'packages', 'concurrency'):
            self.assertNotIn(word, image)
        requires_image = "needs.source.outputs.image == 'true'"
        trusted_ref = ("github.event_name != 'pull_request' && "
                       "(github.ref == format('refs/heads/{0}', github.event.repository.default_branch) || "
                       "startsWith(github.ref, 'refs/tags/v'))")
        self.assertEqual(condition(image), f'{requires_image} && !({trusted_ref})')
        self.assertEqual(condition(publish), f'{requires_image} && {trusted_ref}')
        self.assertIn('    outputs:\n      image: ${{ steps.scope.outputs.image }}\n', source)
        self.assertIn('        id: scope\n        run: python3 tools/shared/pr_image_scope.py --event "$GITHUB_EVENT_PATH"\n', source)
        docker_steps = [step for step in source.split('\n      - ')[1:]
                        if re.search(r'(?m)^\s*docker (?:compose|build|run)\b', step)]
        self.assertEqual(len(docker_steps), 1)
        self.assertIn("\n        if: steps.scope.outputs.image == 'true'\n", docker_steps[0])
        self.assertRegex(docker_steps[0], r'docker build\b[^\n]*--target\s+runtime\b')
        # The trusted caller publishes the image its own job checked, one publication at a time.
        self.assertIn('uses: ./.github/workflows/game-container.yml\n    with:\n      publish: true\n', publish)
        self.assertIn('    concurrency:\n      group: approved-original-assets-runtime\n      cancel-in-progress: false\n', publish)
        self.assertIn('needs: [publish]', announce)
        self.assertIn("needs.publish.result == 'success'", announce)
        # The required check always reports on a pull request that is ready for review and is green only for passed
        # checks (or an unneeded image). A draft runs no check: the source job and the gate are skipped for it, and
        # marking it ready for review starts them.
        self.assertIn("    needs: [source, image]\n    if: always() && github.event_name == 'pull_request' && !github.event.pull_request.draft\n", gate)
        self.assertIn("  pull_request:\n    # A draft runs nothing; marking it ready for review starts the checks.\n    types: [opened, synchronize, reopened, ready_for_review]\n", build)
        self.assertIn("  source:\n    if: github.event_name != 'pull_request' || !github.event.pull_request.draft\n", build)
        self.assertIn('    permissions: {}\n', gate)
        for line in ('SOURCE: ${{ needs.source.result }}', 'IMAGE: ${{ needs.image.result }}', 'IMAGE_NEEDED: ${{ needs.source.outputs.image }}'):
            self.assertIn('          ' + line + '\n', gate)
        script = [line.strip() for line in gate.split('        run: |\n', 1)[1].splitlines() if line.strip()]
        self.assertEqual(script[1:], ['[[ "$SOURCE" == success ]]', 'if [[ "$IMAGE_NEEDED" == false ]]; then', '[[ "$IMAGE" == skipped ]]',
                                      'else', '[[ "$IMAGE" == success ]]', 'fi'])
        self.assertTrue(script[0].startswith('echo '))
        for word in ('continue-on-error', '|| true', 'shell:'):
            self.assertNotIn(word, gate)

    def test_a_missing_package_is_created_with_a_placeholder_before_the_game_image(self):
        workflow = (ROOT / '.github/workflows/game-container.yml').read_text(encoding='utf-8')
        start = workflow.index('      - name: Require a private registry destination and publish validated tags\n')
        step = workflow[start:workflow.index('\n      - name: ', start + 1)]
        # The first answer is kept in an assignment, so any answer but a private package or "missing" stops the step;
        # a placeholder is pushed only for a missing package, and the game image only after a private answer.
        order = [step.index(text) for text in ('state="$(check --missing-ok)"', 'if [[ "$state" == missing ]]; then',
                                               'docker push "$PRODUCTION_IMAGE:package-created"', 'if check; then break; fi',
                                               'docker push "$PRODUCTION_IMAGE:$tag"')]
        self.assertEqual(order, sorted(order))
        self.assertEqual(step.count('docker push'), 3)
        # The placeholder holds no game file: an empty base and one text file.
        self.assertIn("printf 'FROM scratch\\nCOPY README /README\\n' > \"$placeholder/Dockerfile\"", step)

    def test_pull_request_scope_skips_the_image_job_only_for_paths_that_cannot_reach_it(self):
        needed = pr_image_scope.image_tests()
        # What the image job runs, and what those files import (also the launch guard the tests package installs).
        for path in ('tests/shared/build-web-release.test.mjs', 'tests/petz/test_asset_checkout_bytes.py', 'tests/petz/test_runtime_assets.py',
                     'tests/petz/test_server_runtime_assets.py', 'tests/petz/test_private_image_destination.py',
                     'tests/petz/check_native_cursor_browser.py', 'tests/petz/check_browser_mobile_webkit.py',
                     'tests/petz/browser_packet_cache_probe.py', 'tests/petz/native_manual_close.py',
                     'tests/__init__.py', 'tests/petz/__init__.py', 'tests/shared/browser_launch_guard.py'):
            self.assertIn(path, needed)
        self.assertTrue(all((ROOT / path).is_file() for path in needed))
        for path in ('web/petz/app.js', 'web/content/changelog/2026-11-22.json', 'server/shared/server.py', 'deploy/smoke.py', 'tools/petz/assets/tree.py',
                     'resources/oddballz/index.json', 'wasm/native-kernels.wat', 'Dockerfile', '.dockerignore', '.gitattributes', 'compose.yaml',
                     'package.json', 'package-lock.json', 'LICENSE', '.github/workflows/game-build.yml', '.github/workflows/game-container.yml',
                     '.github/workflows/desktop-release.yml', 'desktop/src/main.rs',
                     '.github/workflows/a-new-workflow.yml', 'a-new-root-file.toml', 'tests/petz/check_browser_mobile_webkit.py',
                     'tests/shared/browser_launch_guard.py'):
            self.assertEqual(pr_image_scope.affects_image([path], needed), path)
            self.assertEqual(pr_image_scope.affects_image(['tests/shared/test_changelog.py', path, 'AGENTS.md'], needed), path)
        unrelated = ['tests/shared/test_changelog.py', 'tests/shared/test_production_image_inputs.py', 'tests/petz/a-new.test.mjs',
                     'tests/oddballz/check_browser_oddballz_playpen.py', 'docs/README.md', 'docs/petz/pets/README.md',
                     '.github/wiki/build_wiki.py', *pr_image_scope.UNRELATED, *pr_image_scope.UNRELATED_WORKFLOWS]
        self.assertIsNone(pr_image_scope.affects_image(unrelated, needed))
        self.assertIn('.github/dependabot.yml', pr_image_scope.UNRELATED)
        # Every other workflow is named: a new one is not taken for unrelated.
        # Desktop releases consume the exact published Docker image, so their workflow requires the build.
        self.assertEqual(sorted(['.github/workflows/game-build.yml', '.github/workflows/desktop-release.yml',
                                 pr_image_scope.IMAGE_WORKFLOW, *pr_image_scope.UNRELATED_WORKFLOWS]),
                         sorted('.github/workflows/' + path.name for path in (ROOT / '.github/workflows').iterdir()))

    def test_image_scope_reports_changed_paths_and_fails_closed_without_comparison(self):
        base, head = 'a' * 40, 'b' * 40
        with tempfile.TemporaryDirectory() as temp:
            event, output = Path(temp) / 'event.json', Path(temp) / 'output'
            def answer(payload, listing=b'', error=None):
                event.write_text(json.dumps(payload), encoding='utf-8'); output.write_text('', encoding='utf-8')
                with mock.patch.dict(os.environ, {'GITHUB_OUTPUT': str(output)}), contextlib.redirect_stdout(io.StringIO()), \
                     mock.patch.object(pr_image_scope.subprocess, 'check_output', side_effect=error, return_value=listing) as git:
                    self.assertEqual(pr_image_scope.main(['--event', str(event)]), 0)
                return output.read_text(encoding='utf-8'), git
            request = {'pull_request': {'base': {'sha': base}, 'head': {'sha': head}}}
            text, git = answer(request, b'tests/shared/test_changelog.py\0.github/dependabot.yml\0')
            self.assertEqual(text, 'image=false\n')
            self.assertEqual(git.call_args.args[0], ['git', 'diff', '--name-only', '--no-renames', '-z', base + '...' + head, '--'])
            self.assertEqual(answer(request, b'tests/shared/test_changelog.py\0web/petz/app.js\0')[0], 'image=true\n')
            self.assertEqual(answer(request, b'')[0], 'image=false\n')
            self.assertEqual(answer(request, error=subprocess.CalledProcessError(128, 'git'))[0], 'image=true\n')
            text, git = answer({'pull_request': {'base': {'sha': 'main'}, 'head': {'sha': head}}})
            self.assertEqual(text, 'image=true\n'); git.assert_not_called()
            push = {'ref': 'refs/heads/main', 'before': base, 'after': head}
            with mock.patch.object(pr_image_scope, 'image_tests', side_effect=AssertionError('Unexpected test scan')):
                text, git = answer(push, b'docs/project.md\0')
            self.assertEqual(text, 'image=false\n')
            self.assertEqual(git.call_args.args[0], ['git', 'diff', '--name-only', '--no-renames', '-z', base + '..' + head, '--'])
            self.assertEqual(answer(push, b'docs/project.md\0web/petz/app.js\0')[0], 'image=true\n')
            self.assertEqual(answer(push, b'')[0], 'image=false\n')
            self.assertEqual(answer(push, error=subprocess.CalledProcessError(128, 'git'))[0], 'image=true\n')
            for event_payload in ({'ref': 'main', 'inputs': {}}, dict(push, ref='refs/tags/v1.0.0'),
                                  dict(push, before='0' * 40), {'before': base, 'after': head}):
                with self.subTest(event=event_payload):
                    text, git = answer(event_payload)
                    self.assertEqual(text, 'image=true\n')
                    git.assert_not_called()

    def git_history(self):
        root = Path(self.enterContext(tempfile.TemporaryDirectory()))
        env = {**os.environ, 'GIT_CONFIG_GLOBAL': os.devnull, 'GIT_CONFIG_NOSYSTEM': '1',
               'GIT_TERMINAL_PROMPT': '0', 'GIT_AUTHOR_NAME': 'Test', 'GIT_COMMITTER_NAME': 'Test',
               'GIT_AUTHOR_EMAIL': 'test@example.invalid', 'GIT_COMMITTER_EMAIL': 'test@example.invalid'}

        def git(*args):
            return subprocess.check_output(['git', *args], cwd=root, env=env, encoding='utf-8',
                                           stderr=subprocess.PIPE, timeout=15).strip()

        def commit(message, files):
            for name, content in files.items():
                path = root / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(content, encoding='utf-8')
            git('add', '.')
            git('commit', '-qm', message, '--allow-empty')
            return git('rev-parse', 'HEAD')

        git('init', '-q', '--initial-branch=main', '--object-format=sha1')
        return root, git, commit

    def test_image_scope_compares_real_pull_request_merge_base_and_branch_push_trees(self):
        root, git, commit = self.git_history()
        doc = 'docs/project.md'
        runtime = 'web/petz/app.js'
        fork = commit('Common ancestor', {doc: 'first\n', runtime: 'original\n'})
        base = commit('Base branch changes the runtime', {runtime: 'base runtime\n'})
        git('checkout', '--detach', fork)
        head = commit('Feature branch changes documentation', {doc: 'feature docs\n'})
        request = {'pull_request': {'base': {'sha': base}, 'head': {'sha': head}}}
        push = {'ref': 'refs/heads/main', 'before': base, 'after': head, 'forced': True}

        pr_paths = pr_image_scope.changed_paths(request, root=root)
        self.assertEqual(pr_paths, [doc])
        self.assertIsNone(pr_image_scope.affects_image(pr_paths, set()))
        # A force push also removes the base branch's runtime edit.
        push_paths = pr_image_scope.changed_paths(push, root=root)
        self.assertCountEqual(push_paths, [doc, runtime])
        self.assertEqual(pr_image_scope.affects_image(push_paths, set()), runtime)

    def test_image_scope_compares_real_branch_push_range_and_accepts_empty_tree_diff(self):
        root, _, commit = self.git_history()
        doc = 'docs/project.md'
        runtime = 'web/petz/app.js'
        before = commit('Published tree', {doc: 'first\n', runtime: 'original\n'})
        docs_only = commit('Documentation update', {doc: 'first change\n'})
        commit('Runtime update', {runtime: 'new runtime\n'})
        tip = commit('Final documentation update', {doc: 'second change\n'})
        empty = commit('Empty commit', {})

        def paths(first, last):
            return pr_image_scope.changed_paths({'ref': 'refs/heads/main', 'before': first, 'after': last}, root=root)

        docs_paths = paths(before, docs_only)
        self.assertEqual(docs_paths, [doc])
        self.assertIsNone(pr_image_scope.affects_image(docs_paths, set()))
        mixed_paths = paths(docs_only, tip)
        self.assertCountEqual(mixed_paths, [doc, runtime])
        self.assertEqual(pr_image_scope.affects_image(mixed_paths, set()), runtime)
        self.assertEqual(paths(tip, empty), [])

    def test_python_version_is_the_same_in_the_image_and_in_every_workflow(self):
        found = {'Dockerfile': re.findall(r'(?m)^FROM python:(\d+\.\d+)', (ROOT / 'Dockerfile').read_text(encoding='utf-8'))}
        for path in sorted((ROOT / '.github/workflows').glob('*.yml')):
            found['.github/workflows/' + path.name] = re.findall(r'''python-version:\s*['"]?(\d+\.\d+)''', path.read_text(encoding='utf-8'))
        self.assertTrue(found['Dockerfile'], 'The Dockerfile names no Python base image')
        self.assertEqual(sum(1 for line in (ROOT / 'Dockerfile').read_text(encoding='utf-8').splitlines() if line.startswith('FROM python:')),
                         len(found['Dockerfile']))
        versions = {version for listed in found.values() for version in listed}
        self.assertEqual(len(versions), 1, 'The image and the workflows use different Python versions; change them together: '
                         + '; '.join(f'{name}: {", ".join(listed)}' for name, listed in found.items() if listed))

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
        # The workflow publishes the package compose.yaml pulls; its name does not follow the repository's.
        self.assertIn('image="ghcr.io/${GITHUB_REPOSITORY_OWNER,,}/reframed"', workflow)
        self.assertIn('image: ${PETZ_IMAGE:-ghcr.io/petzreframed/reframed:main}', (ROOT / 'compose.yaml').read_text())
        # The committed named asset tree is built into the files the export reads (docs formats/asset-layout.md).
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
