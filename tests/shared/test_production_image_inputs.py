"""Build-input contracts and the real asset-free web/gzip pipeline; no Docker claim."""
import contextlib
from fnmatch import fnmatchcase
import gzip
import io
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest import mock

from deploy.compression import CompressionIndex
from deploy.web_releases import WebReleases
from tools.shared import ci_unittest, pr_image_scope
from tools.shared.browser_test_scope import affected_games, browser_scope
from tools.shared.desktop_test_scope import desktop_scope
from tools.shared.prepare_http_compression import prepare
from tools.shared.build_game_artifact import allowed

ROOT = Path(__file__).resolve().parents[2]
BROWSER_WORKFLOW = ROOT / '.github/workflows/browser-tests.yml'


def run_steps(workflow):
    """Keep each step's condition with its script, independent of the display name."""
    for step in workflow.split('\n      - ')[1:]:
        run = re.search(r'^(?:        )?run: (.*(?:\n(?:          .*)?)*)', step, re.M)
        if run:
            commands = [line for line in run[1].splitlines() if not line.lstrip().startswith('#')]
            yield step, '\n'.join(commands)


def source_ci_unittest_selectors(source_text):
    selectors = []
    for line in source_text.splitlines():
        if 'python -m tools.shared.ci_unittest ' not in line:
            continue
        tokens = line.split('python -m tools.shared.ci_unittest ', 1)[1].split()
        index = 0
        while index < len(tokens):
            if tokens[index] == '--manifest' and index + 1 < len(tokens):
                selectors.extend(ci_unittest.load_manifest(ROOT / tokens[index + 1]))
                index += 2
            elif tokens[index].startswith('--manifest='):
                selectors.extend(ci_unittest.load_manifest(ROOT / tokens[index].split('=', 1)[1]))
                index += 1
            else:
                selectors.append(tokens[index])
                index += 1
    return selectors


class ImageInputsTests(unittest.TestCase):
    def step_running(self, workflow, *commands):
        matches = [step for step, script in run_steps(workflow) if all(text in script for text in commands)]
        self.assertEqual(len(matches), 1, f'Expected one step running {commands}')
        return matches[0]

    def test_room_performance_only_checks_out_baselines_from_the_event_commit_history(self):
        path = '.github/workflows/performance.yml'
        workflow = (ROOT / path).read_text(encoding='utf-8')
        checkouts = re.findall(r'uses: actions/checkout@[^\n]+\n        with:\n((?:          [^\n]+\n)+)', workflow)
        self.assertEqual(len(checkouts), 4)
        for options in checkouts:
            self.assertNotIn('ref:', options)
            self.assertIn('persist-credentials: false', options)
        baselines = [options for options in checkouts if 'path: baseline-game' in options]
        self.assertEqual(len(baselines), 2)
        for options in baselines:
            self.assertIn('fetch-depth: 0', options)
        selections = [step for step, script in run_steps(workflow)
                      if 'working-directory: baseline-game' in step and 'git checkout --detach' in script]
        self.assertEqual(len(selections), 2)
        for selection in selections:
            self.assertIn('trusted=$(git rev-list "$GITHUB_SHA" | grep -Fxi -- "$BASELINE") || {', selection)
            self.assertIn('git checkout --detach "$trusted"', selection)
        self.assertIsNone(pr_image_scope.affects_image([path], set()))

    def test_browser_fixture_checkout_covers_probes_and_their_imports_without_game_assets(self):
        workflow = BROWSER_WORKFLOW.read_text(encoding='utf-8')
        job = workflow.split('\n  fixtures:\n', 1)[1].split('\n  petz:\n', 1)[0]
        checkout = re.search(r'sparse-checkout: \|\n((?:            [^\n]+\n)+)', job)[1].split()
        self.assertFalse(any(path.startswith('resources') for path in checkout))
        self.assertEqual(job.count('python -m playwright install'), 1)
        pending = [name.replace('.', '/') + '.py' for name in
                   re.findall(r'python -m (?:unittest )?(tests\.\w+\.\w+)', job)]
        self.assertTrue(pending)
        pending += ['tests/shared/requirements.txt', 'tests/oddballz/write-authored-playpen-bundle.mjs',
                    'tests/petz/mod-fixture-build.mjs']
        visited = set()
        while pending:
            name = pending.pop()
            if name in visited:
                continue
            visited.add(name)
            path = ROOT / name
            self.assertTrue(path.is_file(), name)
            self.assertTrue(any(PurePosixPath(name).is_relative_to(folder) for folder in checkout), name)
            if path.suffix not in ('.py', '.js', '.mjs'):
                continue
            pending.extend(pr_image_scope.imported(name, ROOT, set()))
            source = path.read_text(encoding='utf-8')
            pending.extend(re.findall(r"""['"]/?(tests/\w+/[\w./-]+\.(?:m?js|json))['"]""", source))
            for sibling in re.findall(r"""\.with_name\(['"]([^'"]+)['"]\)""", source):
                pending.append(PurePosixPath(name).with_name(sibling).as_posix())
        self.assertIn('tests/shared/browser_gallery_replacement.py', visited)

    def test_playpen_downloads_browser_engines_after_the_nonbrowser_checks(self):
        workflow = BROWSER_WORKFLOW.read_text(encoding='utf-8')
        playpen = workflow.split('\n  oddballz:\n', 1)[1].split('\n  babyz-rebuilt-house:\n', 1)[0]
        install = 'python -m playwright install --with-deps --no-shell chromium webkit'
        self.assertEqual(playpen.count(install), 1)
        before, after = playpen.split(install)
        self.assertLess(before.index('pip install -r tests/shared/requirements.txt'),
                        before.index('python -m tools.oddballz.assets bundle --include-food'))
        self.assertIn('--manifest tests/oddballz/python-asset-suites.txt', before)
        self.assertIn('tests.oddballz.test_browser_oddballz_dynaroo_oracle',
                      ci_unittest.load_manifest(ROOT / 'tests/oddballz/python-asset-suites.txt'))
        self.assertIn('tests/oddballz/asset-suites.txt', before)
        self.assertIn('python -u -m tests.oddballz.check_browser_oddballz_playpen', after)

    def test_browser_checks_select_each_affected_bundle_and_both_for_shared_changes(self):
        from tools.petz.bundle_jxl import BRIDGE, FORMATS_BRIDGE

        for path in ('web/petz/scene.js', 'tests/petz/check_browser_room_cheats.py',
                     'resources/restored-rooms/rooms.json', 'resources/petz/index.json'):
            self.assertEqual(affected_games([path]), (True, False), path)
        self.assertEqual(affected_games(['desktop/src/asset-editor.js']), (True, False))
        self.assertEqual(affected_games(['tests/oddballz/check_browser_oddballz_playpen.py']), (False, True))
        self.assertEqual(affected_games(['web/babyz/index.html']), (False, False))
        self.assertEqual(affected_games(['web/petz/a.js', 'web/oddballz/b.js']), (True, True))
        self.assertEqual(affected_games(None), (True, True))
        for path in (BRIDGE.relative_to(ROOT).as_posix(), FORMATS_BRIDGE.relative_to(ROOT).as_posix(),
                     'web/shared/engine.js', 'tests/shared/requirements.txt', 'resources/shared/photo/1.jxl',
                     BROWSER_WORKFLOW.relative_to(ROOT).as_posix()):
            self.assertEqual(affected_games([path]), (True, True), path)
        self.assertEqual(affected_games(['resources/shared/widescreen/family.jxl']), (True, False))

    def test_browser_scope_selects_fixture_slices_and_asset_jobs_by_section(self):
        # Single-game runtime edits run only that game's browser checks.
        self.assertEqual(browser_scope(['web/petz/scene.js']), {
            'fixtures': True, 'fixtures_petz': True, 'fixtures_shared': False,
            'fixtures_babyz': False, 'fixtures_oddballz': False, 'petz': True, 'oddballz': False,
        })
        self.assertEqual(browser_scope(['web/oddballz/playpen.js']), {
            'fixtures': True, 'fixtures_petz': False, 'fixtures_shared': False,
            'fixtures_babyz': False, 'fixtures_oddballz': True, 'petz': False, 'oddballz': True,
        })
        self.assertEqual(browser_scope(['web/babyz/classic-ui.mjs', 'server/shared/babyz_house.py',
                                        'web/shared/browser-babyz-desktop.js']), {
            'fixtures': True, 'fixtures_petz': False, 'fixtures_shared': False,
            'fixtures_babyz': True, 'fixtures_oddballz': False, 'petz': False, 'oddballz': False,
        })
        # Chooser edits run only the shared cross-game chooser probe.
        self.assertEqual(browser_scope(['web/games/chooser.js']), {
            'fixtures': True, 'fixtures_petz': False, 'fixtures_shared': True,
            'fixtures_babyz': False, 'fixtures_oddballz': False, 'petz': False, 'oddballz': False,
        })
        # Resource-only and AI Asset Editor edits skip asset-free fixtures and run only the matching asset job.
        self.assertEqual(browser_scope(['resources/petz/index.json']), {
            'fixtures': False, 'fixtures_petz': False, 'fixtures_shared': False,
            'fixtures_babyz': False, 'fixtures_oddballz': False, 'petz': True, 'oddballz': False,
        })
        self.assertEqual(browser_scope(['desktop/src/editor-assets.js', 'tools/shared/build_desktop_editor.mjs']), {
            'fixtures': False, 'fixtures_petz': False, 'fixtures_shared': False,
            'fixtures_babyz': False, 'fixtures_oddballz': False, 'petz': True, 'oddballz': False,
        })
        self.assertEqual(browser_scope(['resources/oddballz/index.json']), {
            'fixtures': False, 'fixtures_petz': False, 'fixtures_shared': False,
            'fixtures_babyz': False, 'fixtures_oddballz': False, 'petz': False, 'oddballz': True,
        })
        # Non-browser files (Rust desktop, Petz changelogs, CI scripts, unrelated unit tests/manifests) run nothing.
        for path in ('desktop/src/main.rs', 'web/content/changelog/2026-12-25-pr-1.json',
                     'resources/babyz/index.json', 'tools/shared/publish_changelog_discord.py',
                     'tests/shared/required-component-suites.txt', 'tests/shared/test_production_image_inputs.py',
                     'tests/babyz/test_installed_kitchen.py'):
            with self.subTest(path=path):
                self.assertFalse(any(browser_scope([path]).values()), path)
        # Browser probes and their imported shared helpers select their exact slices.
        self.assertEqual(browser_scope(['tests/petz/check_browser_file_backup.py']), {
            'fixtures': True, 'fixtures_petz': True, 'fixtures_shared': False,
            'fixtures_babyz': False, 'fixtures_oddballz': False, 'petz': False, 'oddballz': False,
        })
        self.assertEqual(browser_scope(['tests/petz/check_browser_room_cheats.py']), {
            'fixtures': False, 'fixtures_petz': False, 'fixtures_shared': False,
            'fixtures_babyz': False, 'fixtures_oddballz': False, 'petz': True, 'oddballz': False,
        })
        self.assertTrue(all(browser_scope(['tests/shared/browser_launch_guard.py']).values()))
        self.assertTrue(all(browser_scope(['web/shared/browser-i18n.js']).values()))
        self.assertTrue(all(browser_scope(None).values()))

    def test_desktop_scope_splits_editor_js_and_linux_rust_checks(self):
        workflow = (ROOT / '.github/workflows/desktop-tests.yml').read_text(encoding='utf-8')
        triggers = workflow.split('\npermissions:\n', 1)[0]
        for unused in ('web/shared/browser-babyz-desktop.js', 'web/babyz/icons/**', 'web/oddballz/icons/**'):
            self.assertNotIn(unused, triggers)
        self.assertEqual(desktop_scope(['desktop/src/editor-assets.js', 'desktop/tests/editor-assets.test.mjs']),
                         {'editor': True, 'rust': False})
        self.assertEqual(desktop_scope(['tools/shared/build_desktop_editor.mjs', 'web/petz/custom-breed-file.js']),
                         {'editor': True, 'rust': False})
        self.assertEqual(desktop_scope(['desktop/src/main.rs', 'desktop/Cargo.lock']),
                         {'editor': False, 'rust': True})
        self.assertEqual(desktop_scope(['web/petz/browser-desktop-scene.js', 'web/shared/browser-name-tags.js']),
                         {'editor': False, 'rust': True})
        self.assertEqual(desktop_scope(['desktop/src/editor-assets.js', 'desktop/src/main.rs']),
                         {'editor': True, 'rust': True})
        self.assertEqual(desktop_scope(['desktop/online/PetzOnline.cs', 'tools/shared/build_online_desktop.ps1']),
                         {'editor': False, 'rust': False})
        self.assertEqual(desktop_scope(['.github/workflows/desktop-tests.yml']),
                         {'editor': True, 'rust': True})
        self.assertEqual(desktop_scope(None), {'editor': True, 'rust': True})

    def test_wiki_workflow_filters_pr_paths_and_source_checks_deletions(self):
        wiki_wf = (ROOT / '.github/workflows/wiki.yml').read_text(encoding='utf-8')
        triggers = wiki_wf.split('\npermissions:\n', 1)[0]
        push_block, pr_block = triggers.split('\n  pull_request:\n', 1)
        self.assertNotIn('paths:', push_block)
        pr_paths = set(re.findall(r"^      - '([^']+)'$", pr_block, re.M))
        self.assertEqual(pr_paths, {'docs/**', '.github/wiki/**', '.github/workflows/wiki.yml'})
        build_wf = (ROOT / '.github/workflows/game-build.yml').read_text(encoding='utf-8')
        self.assertIn("if: steps.scope.outputs.wiki_links == 'true'", build_wf)
        self.assertIn("python3 -I -m unittest discover -s .ci-wiki-check/.github/wiki -p 'test_*.py'", build_wf)

    def test_authored_fixtures_filters_by_petz_test_areas(self):
        from tests.petz import authored_fixtures

        all_items = authored_fixtures.selected_fixtures('')
        self.assertEqual(all_items, authored_fixtures.SELECTIONS)
        for area in ('petz', 'oddballz', 'babyz'):
            subset = authored_fixtures.selected_fixtures(area)
            self.assertTrue(subset, area)
            self.assertTrue(all(item.startswith(f'tests.{area}.') for item in subset), area)
        self.assertEqual(authored_fixtures.selected_fixtures('shared'), ())
        combined = authored_fixtures.selected_fixtures('petz,babyz')
        self.assertEqual(len(combined), len(authored_fixtures.selected_fixtures('petz'))
                         + len(authored_fixtures.selected_fixtures('babyz')))

    def test_windows_checkout_and_triggers_cover_browser_imports(self):
        workflow_path = '.github/workflows/windows-tests.yml'
        workflow = (ROOT / workflow_path).read_text(encoding='utf-8')
        paths = set(re.findall(r"^      - '([^']+)'$", workflow.partition('permissions:')[0], re.M))
        checkout = set(re.findall(r'^            /(\S+)$', workflow, re.M))
        # web/content/ui-en.json is imported at runtime by browser-i18n.js, so checkout keeps it without triggering Windows on copy edits.
        self.assertIn('web/content/ui-en.json', checkout)
        self.assertNotIn('web/content/ui-en.json', paths)
        self.assertEqual(paths, (checkout - {'web/content/ui-en.json'}) | {workflow_path})
        self.assertFalse(pr_image_scope.affects_image([workflow_path]))
        pending = [ROOT / path for path in re.findall(r'^            (tests/\S+\.test\.mjs)$', workflow, re.M)]
        self.assertEqual(set(pending), {ROOT / path for path in checkout if path.endswith('.test.mjs')})
        self.assertIn('resources/petz/sounds/**', checkout)
        self.assertIn('tests/petz/native_acm_oracle.py', checkout)
        visited = set()
        while pending:
            module = pending.pop()
            if module in visited:
                continue
            visited.add(module)
            self.assertIn(module.relative_to(ROOT).as_posix(), checkout)
            for name in re.findall(r"""\b(?:from\s*|import\(\s*)['"](\.[^'"]+)['"]""",
                                   module.read_text(encoding='utf-8')):
                pending.append((module.parent / name.partition('?')[0]).resolve())

    def test_cached_pr_requirements_trigger_consumers_without_rebuilding_image(self):
        manifest = 'tests/shared/requirements.txt'
        self.assertTrue((ROOT / manifest).is_file())
        self.assertIsNone(pr_image_scope.affects_image([manifest]))
        consumers = []
        for path in sorted((ROOT / '.github/workflows').glob('*.yml')):
            workflow = path.read_text(encoding='utf-8')
            triggers, jobs = workflow.split('\njobs:\n', 1)
            pr = re.search(r'^  pull_request:.*(?:\n(?:    .*)?)*', triggers, re.M)
            if not pr:
                continue
            for name, job in re.findall(r'^  ([\w-]+):\n((?:(?:    .*)?\n)+)', jobs, re.M):
                scripts = '\n'.join(script for _, script in run_steps(job))
                if f'pip install -r {manifest}' not in scripts:
                    continue
                consumers.append((path.name, name))
                with self.subTest(workflow=path.name, job=name):
                    if '    paths:' in pr[0]:
                        self.assertTrue(any(fnmatchcase(manifest, pattern) for pattern in
                                            re.findall(r"^      - '([^']+)'$", pr[0], re.M)), manifest)
                    self.assertIn(f'cache: pip\n          cache-dependency-path: {manifest}', job)
                    if 'npm ci --ignore-scripts' in scripts:
                        self.assertIn('cache: npm\n          cache-dependency-path: package-lock.json', job)
        self.assertTrue(consumers, 'No pull request jobs install the shared requirements')

    def test_browser_paths_cover_mod_panel_and_worker_imports(self):
        workflow = BROWSER_WORKFLOW.read_text(encoding='utf-8')
        paths = re.findall(r"^      - '([^']+)'$", workflow.split('\npermissions:', 1)[0], re.M)
        pending = [ROOT / name for name in (
            'tests/petz/mod-fixture-build.mjs', 'web/petz/browser-mods-panel.js',
            'web/petz/browser-mod-service.js', 'web/petz/browser-mod-boot.js',
            'web/petz/browser-mod-archive-worker.js')]
        imports = re.compile(r"""(?:\bfrom\s*|\bimport\s*\(?\s*|\bnew URL\(\s*)['"](\.[^'"]+\.(?:m?js))['"]""")
        visited = set()
        while pending:
            module = pending.pop()
            if module in visited:
                continue
            visited.add(module)
            relative = PurePosixPath('/') / module.relative_to(ROOT).as_posix()
            covered = any(relative.is_relative_to('/' + pattern[:-3]) if pattern.endswith('/**')
                          else relative.match('/' + pattern) for pattern in paths)
            self.assertTrue(covered, f'Mods upgrade PR misses changes to {relative}')
            for dependency in imports.findall(module.read_text(encoding='utf-8')):
                pending.append((module.parent / dependency).resolve())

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
        self.assertNotIn('web-build', dependencies('asset-brotli-check'))
        self.assertIn('web-build', dependencies('record-tools'))
        self.assertNotIn('record-tools', dependencies('default'))
        check = (ROOT / 'Dockerfile').read_text().split('AS asset-brotli-check', 1)[1].split('\nFROM ', 1)[0]
        self.assertIn('COPY tools/shared/http_brotli.mjs tools/shared/', check)
        self.assertNotIn('COPY --from=runtime_assets', check)
        for directory in ('assets', 'http-compression'):
            self.assertIn(f'--mount=type=bind,from=runtime_assets,source=/{directory},target=/check/{directory}', check)

    def test_main_workflow_delegates_only_checked_trusted_publication(self):
        workflow = (ROOT / '.github/workflows/game-build.yml').read_text()
        source, publish = workflow.split('\n  publish:', 1)
        self.assertIn('docker compose config --quiet', source)
        self.assertRegex(publish, r'needs:\s*source\b')
        self.assertIn("github.event_name != 'pull_request'", publish)
        self.assertIn('github.event.repository.default_branch', publish)
        self.assertIn('refs/tags/v', publish)
        self.assertIn('uses: ./.github/workflows/game-container.yml', publish)
        self.assertRegex(publish, r'packages:\s*write\b')
        self.assertNotIn('secrets:', publish.split('\n  desktop-release:', 1)[0])
        self.assertNotIn('docker push', workflow)
        self.assertFalse((ROOT / '.github/workflows/game-prepared-private.yml').exists())
        self.assertFalse((ROOT / '.github/workflows/game-runtime-private.yml').exists())

    def test_manual_desktop_verification_reuses_an_image_and_keeps_publication_opt_in(self):
        workflow = (ROOT / '.github/workflows/desktop-release.yml').read_text(encoding='utf-8')
        manual, reusable = workflow.split('  workflow_call:', 1)
        self.assertIn('workflow_dispatch:', manual)
        self.assertIn('      image:', manual)
        self.assertNotIn('publish_release', manual)
        self.assertRegex(reusable, r'publish_release:\n[^\n]*\n\s+type: boolean\n\s+default: false')
        self.assertIn('docker pull "$IMAGE"', workflow)
        prepare = workflow.split('  package:\n', 1)[0]
        self.assertIn('--entrypoint python "$IMAGE" -m tools.shared.prepare_desktop --game all', prepare)
        self.assertIn('--web-release /app/web-release --assets /app/assets --out /out/game-payloads', prepare)
        self.assertIn('src=$GITHUB_WORKSPACE/tools,dst=/app/tools,readonly', prepare)
        self.assertIn('src=$RUNNER_TEMP/desktop-export,dst=/out', prepare)
        for game in ('petz', 'oddballz', 'babyz'):
            self.assertIn('name: desktop-game-data-' + game + '\n          path: ${{ runner.temp }}/desktop-export/game-payloads/' + game + '/', prepare)
        self.assertNotIn('tar -czf', prepare)
        self.assertIn('name: desktop-game-data-${{ matrix.game }}\n          path: desktop/payload', workflow)
        self.assertIn('test -s "payload/$GAME/index.html"', workflow)
        self.assertNotIn('docker cp ', prepare)
        self.assertIn('game: [petz, oddballz, babyz]', workflow)
        self.assertIn('os: [windows-2022, macos-15-intel, ubuntu-24.04]', workflow)
        package, release = workflow.split('  package:\n', 1)[1].split('  release:\n', 1)
        self.assertIn('- os: macos-15-intel\n            bundle: app,dmg\n            platform: macos-universal', package)
        self.assertIn('rustup target add aarch64-apple-darwin x86_64-apple-darwin', package)
        self.assertIn('target=(--target universal-apple-darwin)', package)
        cargo = re.search(r'uses: actions/cache@[0-9a-f]{40}[^\n]*\n        with:\n'
                         r'          path: \|\n((?:            [^\n]+\n)+)          key: ([^\n]+)', package)
        self.assertIsNotNone(cargo)
        self.assertEqual(set(cargo[1].split()), {
            '~/.cargo/registry/cache', '~/.cargo/registry/index', '~/.cargo/registry/src', 'desktop/target',
        })
        self.assertEqual(
            cargo[2],
            "desktop-cargo-${{ runner.os }}-${{ runner.arch }}-${{ steps.rust-toolchain.outputs.rustc }}-${{ hashFiles('desktop/Cargo.toml', 'desktop/Cargo.lock', 'desktop/vendor/**') }}",
        )
        self.assertLess(package.index('--prepare-vendor desktop/vendor --rustc-key'), package.index('uses: actions/cache@'))
        self.assertIn('-- --locked', package)
        self.assertLess(package.index('tauri build'), package.index('python tools/shared/check_desktop_installer.py'))
        self.assertLess(package.index('python tools/shared/check_desktop_installer.py'),
                        package.index('--prune-target desktop/target'))
        self.assertLess(package.index('--prune-target desktop/target'), package.index('actions/upload-artifact@'))
        self.assertIn('    needs: package\n    if: inputs.publish_release == true', release)
        for key in ('PRIVATE_KEY', 'KEY_PASSWORD'):
            self.assertIn('inputs.publish_release && secrets.DESKTOP_UPDATER_' + key, workflow)
        caller = (ROOT / '.github/workflows/game-build.yml').read_text(encoding='utf-8')
        desktop = caller.split('  desktop-release:\n', 1)[1].split('  pr-gate:\n', 1)[0]
        self.assertIn('image: ${{ needs.publish.outputs.published_image }}\n      publish_release: true', desktop)

    def test_desktop_matrix_checkout_includes_declared_icons_without_game_modules(self):
        workflow = (ROOT / '.github/workflows/desktop-release.yml').read_text()
        package = workflow.split('\n  package:\n', 1)[1].split('\n  release:\n', 1)[0]
        self.assertIn('sparse-checkout-cone-mode: false', package)
        patterns = re.search(r'sparse-checkout: \|\n((?:            [^\n]+\n)+)', package)[1].split()
        needed = {'desktop/Cargo.lock', 'desktop/src/main.rs', 'tools/shared/check_desktop_installer.py',
                  'tools/shared/desktop_updates.py', 'tools/shared/prune_cargo_cache.py'}
        for game in ('tauri', 'petz', 'oddballz', 'babyz'):
            config = ROOT / 'desktop' / f'{game}.conf.json'
            needed.add(config.relative_to(ROOT).as_posix())
            for icon in json.loads(config.read_text())['bundle']['icon']:
                needed.add((config.parent / icon).resolve().relative_to(ROOT).as_posix())
        root, git, commit = self.git_history()
        unused = {'web/oddballz/app.js', 'web/petz/app.js', 'web/vendor/fflate.js', 'resources/petz/index.json'}
        commit('Fixture package files', dict.fromkeys(needed | unused, 'fixture'))
        git('sparse-checkout', 'set', '--no-cone', *patterns)
        self.assertEqual({p for p in needed | unused if (root / p).is_file()}, needed)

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
        # Only the trusted publish job and its Manual: Publish caller may write packages.
        self.assertEqual([name for name, text in workflows.items() for _ in re.findall(r'packages:\s*write', text)],
                         ['game-build.yml', 'publish.yml'])
        self.assertRegex(publish, r'packages:\s*write\b')
        # Exactly one manual workflow can publish: Manual: Publish (publish.yml).
        manual_publish_workflows = [
            name for name, text in workflows.items()
            if '\n  workflow_dispatch:' in text.split('\npermissions:\n', 1)[0]
            and re.search(r'packages:\s*write', text)
        ]
        self.assertEqual(manual_publish_workflows, ['publish.yml'])
        manual_publish = workflows['publish.yml']
        self.assertIn("name: 'Manual: Publish'", manual_publish)
        manual_triggers = manual_publish.split('\npermissions:\n', 1)[0]
        self.assertIn('\n  workflow_dispatch:\n', manual_triggers)
        for forbidden_trigger in ('pull_request:', 'push:', 'schedule:'):
            self.assertNotIn(forbidden_trigger, manual_triggers)
        validate_ref_job = re.search(r'^  validate-ref:\n((?:(?:    .*)?\n)+)', manual_publish, re.M)[1]
        self.assertNotIn('write', validate_ref_job)
        manual_publish_job = re.search(r'^  publish:\n((?:(?:    .*)?\n)+)', manual_publish, re.M)[1]
        self.assertIn('needs: validate-ref', manual_publish_job)
        self.assertIn("if: github.ref == format('refs/heads/{0}', github.event.repository.default_branch) || startsWith(github.ref, 'refs/tags/v')", manual_publish_job)
        self.assertIn('uses: ./.github/workflows/game-build.yml', manual_publish_job)
        for secret in ('DESKTOP_UPDATER_PRIVATE_KEY', 'DESKTOP_UPDATER_KEY_PASSWORD', 'CHANGELOG_DISCORD_WEBHOOK'):
            self.assertIn(f'{secret}: ${{{{ secrets.{secret} }}}}', manual_publish_job)
        # The called workflow asks for no rights and reads no secret: it has the calling job's token, never more.
        for word in ('permissions:', 'packages:', 'secrets.', 'concurrency:', 'upload-artifact'):
            self.assertNotIn(word, container)
        self.assertRegex(container, r'workflow_call:\n    inputs:\n      publish:\n(?:        .*\n)*?        type: boolean\n        default: false\n')
        # Main-branch publication runs on an eight-hour schedule or Manual: Publish (workflow_call), not immediately on PR merge.
        triggers = build.split('\npermissions:\n', 1)[0]
        self.assertRegex(triggers, r"(?m)^  push:\n    tags: \['v\*'\]$")
        self.assertNotIn('branches:', triggers)
        self.assertRegex(triggers, r"(?m)^  schedule:\n    - cron: '0 \*/8 \* \* \*'$")
        self.assertNotIn('\n  workflow_dispatch:', triggers)
        self.assertIn('\n  workflow_call:', triggers)
        for secret in ('DESKTOP_UPDATER_PRIVATE_KEY', 'DESKTOP_UPDATER_KEY_PASSWORD', 'CHANGELOG_DISCORD_WEBHOOK'):
            self.assertIn(f'      {secret}:\n        required: false', triggers)
        self.assertEqual(source.count('fetch-tags: true'), 2)
        # It decides again by itself, and every step that reaches the registry or the package API waits for that.
        publish_expr = ("inputs.publish && github.event_name != 'pull_request' && (github.event_name == 'schedule' || github.ref == "
                        "format('refs/heads/{0}', github.event.repository.default_branch) || startsWith(github.ref, 'refs/tags/v'))")
        decided = next(line.strip() for line in container.splitlines() if line.strip().startswith('PUBLISH:'))
        self.assertEqual(decided, f"PUBLISH: ${{{{ {publish_expr} }}}}")
        for key in ('petz', 'oddballz', 'babyz', 'pet_picture'):
            expected_check = f"CHECK_{key.upper()}: ${{{{ inputs.check_{key} || ({publish_expr}) }}}}"
            self.assertIn(expected_check, container)
        guarded = []
        for step in container.split('\n      - ')[1:]:
            writes = any(word in step for word in ('docker login', 'docker push', 'docker tag', 'require_private_image', 'PRODUCTION_IMAGE=',
                                                   'PRODUCTION_PICTURE_IMAGE=', 'GHCR_TOKEN'))
            self.assertEqual("\n        if: env.PUBLISH == 'true'\n" in step, writes, step.splitlines()[0])
            guarded.append(writes)
        self.assertEqual(guarded.count(True), 2)
        # A pull request's caller: after the source checks, when the changed paths reach the image, without rights or secrets.
        self.assertRegex(image, r'needs:\s*source\b')
        self.assertRegex(publish, r'needs:\s*source\b')
        self.assertIn('npm run verify:wasm', source)
        self.assertNotIn('npm run verify:wasm', container)
        self.assertIn('npm ci --ignore-scripts', source)
        self.assertIn('RUN npm ci --ignore-scripts', (ROOT / 'Dockerfile').read_text())
        self.assertNotIn('npm ci', container)
        self.assertNotIn('tools/shared/check_changelog.py', container)
        source_tests = source_ci_unittest_selectors(source)
        for suite in ('deploy.test_cache', 'deploy.test_compression', 'deploy.test_web_releases',
                      'tests.petz.test_asset_checkout_bytes', 'tests.petz.test_runtime_assets',
                      'tests.petz.test_server_runtime_assets', 'deploy.test_container_readiness', 'deploy.test_check_oddballz_image'):
            with self.subTest(suite=suite):
                self.assertEqual(source_tests.count(suite), 1)
                self.assertNotIn(suite, container.split())
        self.assertIn('uses: ./.github/workflows/game-container.yml\n    with:\n      publish: false\n', image)
        self.assertIn('    permissions:\n      contents: read\n    uses:', image)
        for word in ('secrets', 'packages', 'concurrency'):
            self.assertNotIn(word, image)
        requires_image = "needs.source.outputs.image == 'true'"
        trusted_ref = ("github.event_name != 'pull_request' && "
                       "(github.event_name == 'schedule' || "
                       "github.ref == format('refs/heads/{0}', github.event.repository.default_branch) || "
                       "startsWith(github.ref, 'refs/tags/v'))")
        self.assertEqual(condition(image), f'{requires_image} && !({trusted_ref})')
        self.assertEqual(condition(publish), f'{requires_image} && {trusted_ref}')
        self.assertIn('    outputs:\n      image: ${{ steps.scope.outputs.image }}\n'
                      '      image_petz: ${{ steps.scope.outputs.image_petz }}\n'
                      '      image_oddballz: ${{ steps.scope.outputs.image_oddballz }}\n'
                      '      image_babyz: ${{ steps.scope.outputs.image_babyz }}\n'
                      '      image_pet_picture: ${{ steps.scope.outputs.image_pet_picture }}\n', source)
        self.assertIn('        id: scope\n        run: python3 tools/shared/pr_image_scope.py --event "$GITHUB_EVENT_PATH"\n', source)
        # Manual runs and tag pushes still supply the commit-specific engine artifact to Mods;
        # scheduled runs without unpublished image changes skip tests and artifact upload.
        schedule_guard = "(github.event_name != 'schedule' || steps.scope.outputs.image == 'true')"
        source_guard = f"steps.scope.outputs.source_checks == 'true' && {schedule_guard}"
        unit_guard = "steps.test_dependencies.outcome == 'success' && !cancelled()"
        package_condition = f"(github.event_name != 'pull_request' || (steps.scope.outputs.source_checks == 'true' && steps.scope.outputs.run_package == 'true')) && {schedule_guard}"
        package = self.step_running(source, 'python tools/shared/build_game_artifact.py')
        self.assertIn(f'\n        if: {package_condition}\n', package)
        before_scope, after_scope = source.split('        id: scope\n', 1)
        self.assertIn('tools/shared/check_changelog.py', before_scope)
        for step in after_scope.split('\n      - ')[1:]:
            condition_line = re.search(r'^        if: (.+)$', step, re.M)
            self.assertIsNotNone(condition_line, step.splitlines()[0])
            cond = condition_line[1]
            self.assertTrue(
                cond in (
                    f"&game_checks {source_guard}", '*game_checks',
                    f"always() && !cancelled() && {source_guard}",
                    "steps.scope.outputs.image == 'true'",
                    "steps.scope.outputs.wiki_links == 'true'",
                    f"github.event_name != 'pull_request' && {schedule_guard}",
                    package_condition,
                )
                or cond.startswith(f"{source_guard} && ")
                or cond.startswith(f"{unit_guard} && "),
                cond,
            )
        docker_steps = [step for step in source.split('\n      - ')[1:]
                        if re.search(r'\bdocker (?:compose|buildx?|run)\b', step)]
        self.assertEqual(len(docker_steps), 1)
        self.assertIn("\n        if: steps.scope.outputs.image == 'true'\n", docker_steps[0])
        self.assertIn('docker compose config --quiet', docker_steps[0])
        self.assertNotRegex(source, r'\bdocker buildx?\b')
        node_suite = 'tests/shared/build-web-release.test.mjs'
        self.assertIn(node_suite, (ROOT / 'tests/shared/component-suites.txt').read_text().splitlines())
        self.assertNotIn(node_suite, container)
        # The trusted caller publishes the image its own job checked, one publication at a time.
        self.assertIn('uses: ./.github/workflows/game-container.yml\n    with:\n      publish: true\n', publish)
        self.assertIn('    concurrency:\n      group: approved-original-assets-runtime\n      cancel-in-progress: false\n', publish)
        self.assertIn('needs: [publish, desktop-release]', announce)
        self.assertIn("needs.publish.result == 'success'", announce)
        self.assertIn("needs.desktop-release.result == 'success'", announce)
        # The required check always reports on a pull request that is ready for review and is green only for passed
        # checks (or an unneeded image). A draft runs no check: the source job and the gate are skipped for it, and
        # marking it ready for review starts them.
        self.assertIn("    needs: [source, image]\n    if: always() && github.event_name == 'pull_request' && !github.event.pull_request.draft\n", gate)
        self.assertRegex(build, r'(?m)^  pull_request:\n(?:    #.*\n)*    types: \[opened, synchronize, reopened, ready_for_review\]$')
        self.assertRegex(source, r"(?m)^    if: github\.event_name != 'pull_request' \|\| !github\.event\.pull_request\.draft$")
        self.assertIn('    permissions:\n      checks: read\n    steps:\n', gate)
        for line in ('SOURCE: ${{ needs.source.result }}', 'IMAGE: ${{ needs.image.result }}', 'IMAGE_NEEDED: ${{ needs.source.outputs.image }}'):
            self.assertIn('          ' + line + '\n', gate)
        first = self.step_running(gate, '[[ "$SOURCE" == success ]]')
        others = self.step_running(gate, 'gh api --paginate')
        self.assertLess(gate.index(first), gate.index(others))
        script = [line.strip() for line in first.split('        run: |\n', 1)[1].splitlines() if line.strip()]
        self.assertEqual(script[1:], ['[[ "$SOURCE" == success ]]', 'if [[ "$IMAGE_NEEDED" == false ]]; then', '[[ "$IMAGE" == skipped ]]',
                                      'else', '[[ "$IMAGE" == success ]]', 'fi'])
        self.assertTrue(script[0].startswith('echo '))
        # A workflow with a path filter cannot be a required check, so the gate reads the other checks of the head
        # commit: it waits while one runs and fails for any result other than success, skipped or neutral.
        for text in ('HEAD_SHA: ${{ github.event.pull_request.head.sha }}', 'commits/$HEAD_SHA/check-runs', 'select(.name != "pr-gate")',
                     'select(.status != "completed")',
                     'select(.conclusion != "success" and .conclusion != "skipped" and .conclusion != "neutral")'):
            self.assertIn(text, others)
        self.assertEqual(others.count('exit 1'), 2)
        for word in ('continue-on-error', '|| true', 'shell:'):
            self.assertNotIn(word, gate)

    @unittest.skipUnless(shutil.which('bash') and shutil.which('jq'), 'The PR gate runs in Bash with jq')
    def test_pr_gate_waits_for_long_javascript_analysis(self):
        build = (ROOT / '.github/workflows/game-build.yml').read_text(encoding='utf-8')
        gate = build.split('  pr-gate:\n', 1)[1].split('\n  announce-changelog:', 1)[0]
        script = self.step_running(gate, 'gh api --paginate').split('        run: |\n', 1)[1]
        # Advance the gate clock past the usual limit, a long successful scan, then the final deadline.
        commands = r"""
        poll=0
        gh() {
          if (( poll < 2 )); then echo "$pending"; else echo "$final"; fi | jq -c "${!#}"
        }
        sleep() {
          case "$poll" in
            0) SECONDS=4201 ;;
            1) SECONDS=20880 ;;
            2) SECONDS=21301 ;;
            *) exit 99 ;;
          esac
          poll=$((poll + 1))
        }
        """
        def response(names, result=None, failed=False):
            rows = [dict(name=name, status='completed' if result else 'in_progress', conclusion=result)
                    for name in names]
            if failed:
                rows.append(dict(name='wiki', status='completed', conclusion='failure'))
            return json.dumps({'check_runs': rows + [dict(name='pr-gate', status='in_progress')]})

        analysis = 'Analyze (javascript-typescript)'
        for pending, final, expected, message in [
            (response([analysis]), response([analysis], 'success'), 0, f'success {analysis}'),
            (response([analysis]), response([analysis], 'failure'), 1, f'Not passed: {analysis}'),
            (response([analysis]), response([analysis], 'cancelled'), 1, f'Not passed: {analysis}'),
            (response([analysis]), response([analysis]), 1, f'Still running: {analysis}'),
            (response(['Petz']), response(['Petz'], 'success'), 1, 'Still running: Petz'),
            (response(['Petz', analysis]), response([analysis], 'success'), 1, 'Still running: Petz'),
            (response([analysis], failed=True), response([analysis], 'success'), 1, 'Not passed: wiki'),
        ]:
            with self.subTest(pending=pending, final=final):
                result = subprocess.run(['bash', '--noprofile', '--norc', '-eo', 'pipefail', '-c', commands + script],
                                        env={**os.environ, 'pending': pending, 'final': final},
                                        text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=10)
                self.assertEqual(result.returncode, expected, result.stdout)
                self.assertIn(message, result.stdout)
                if pending == response([analysis]):
                    self.assertIn(f'70 of 355 minutes: {analysis}', result.stdout)
                if pending == final:
                    self.assertIn(f'348 of 355 minutes: {analysis}', result.stdout)
        self.assertIn('timeout-minutes: 360', gate)

    def test_publication_pushes_only_the_two_checked_images_under_matching_tags(self):
        workflow = (ROOT / '.github/workflows/game-container.yml').read_text(encoding='utf-8')
        step = self.step_running(workflow, 'docker push')
        self.assertIn("        if: env.PUBLISH == 'true'\n", step)
        self.assertIn('GHCR_TOKEN: ${{ github.token }}', step)
        self.assertLess(step.index('docker login ghcr.io'), step.index('docker push'))
        self.assertLess(step.index('"$PICTURE_IMAGE_ID"'), step.index('docker tag'))
        # The exact pushes and tags, and no push anywhere else in the workflow.
        self.assertEqual(re.findall(r'docker push "([^"]+)"', step), ['$ref'])
        self.assertEqual(re.findall(r'push_checked_tag "([^"]+)"', step), [
            '$PRODUCTION_IMAGE:$tag', '$PRODUCTION_PICTURE_IMAGE:$tag',
            '$PRODUCTION_PICTURE_IMAGE:$PRODUCTION_CHANNEL', '$PRODUCTION_IMAGE:$PRODUCTION_CHANNEL'])
        self.assertLess(step.index('[[ "${picture_digest%@*}"'), step.index('push_checked_tag "$PRODUCTION_PICTURE_IMAGE:$PRODUCTION_CHANNEL"'))
        self.assertEqual(workflow.count('docker push'), step.count('docker push'))
        self.assertEqual(re.findall(r'docker tag "([^"]+)" "([^"]+)"', step), [
            ('$READY_IMAGE', '$PRODUCTION_IMAGE:$tag'), ('$READY_IMAGE', '$PRODUCTION_IMAGE:$PRODUCTION_CHANNEL'),
            ('$PICTURE_IMAGE', '$PRODUCTION_PICTURE_IMAGE:$tag'), ('$PICTURE_IMAGE', '$PRODUCTION_PICTURE_IMAGE:$PRODUCTION_CHANNEL')])
        self.assertEqual(workflow.count('docker tag'), step.count('docker tag'))

    @unittest.skipUnless(shutil.which('bash'), 'The publication step runs in Bash')
    def test_publication_retries_only_missing_blobs_and_stops_before_advancing_channels(self):
        workflow = (ROOT / '.github/workflows/game-container.yml').read_text(encoding='utf-8')
        script = self.step_running(workflow, 'docker push').split('        run: |\n', 1)[1]
        # Run the publishing step with no network, real credentials, or delays.
        commands = r"""
        export GHCR_TOKEN=unused GITHUB_ACTOR=ci GITHUB_SHA=source READY_ASSET_SHA=0123456789abcdef
        export READY_IMAGE=game PICTURE_IMAGE=picture PICTURE_IMAGE_ID=checked
        export PRODUCTION_IMAGE=registry/game PRODUCTION_PICTURE_IMAGE=registry/picture PRODUCTION_CHANNEL=main
        export GITHUB_OUTPUT=output GITHUB_STEP_SUMMARY=summary
        sleep() { echo "$1" >> waits; }
        docker() {
          case "$1" in
            login) read -r token || test "$token" = unused ;;
            tag) return 0 ;;
            image)
              if [[ "$5" == picture ]]; then echo checked
              else printf '%s@sha256:%064d\n' "${5%:*}" 1; fi ;;
            push)
              echo "$2" >> pushes
              if [[ "$failure" == late && "$2" == registry/game:sha-* ]]; then
                if (( $(wc -l < pushes) < 5 )); then echo 'blob unknown' >&2; return 7; fi
              elif [[ "$failure" != late && "$2" == registry/picture:sha-* ]]; then
                if [[ "$failure" == once && -e retry ]]; then return 0; fi
                : > retry
                if [[ "$failure" == denied ]]; then echo 'denied' >&2
                else echo 'unknown blob' >&2; fi
                return 7
              fi ;;
            *) return 2 ;;
          esac
        }
        """
        tag = 'sha-source-assets-0123456789ab'
        game, picture = 'registry/game:' + tag, 'registry/picture:' + tag
        for failure, attempts in [('once', 2), ('late', 5), ('permanent', 5), ('denied', 1)]:
            with self.subTest(failure=failure), tempfile.TemporaryDirectory() as folder:
                result = subprocess.run(['bash', '--noprofile', '--norc', '-eo', 'pipefail', '-c', commands + script],
                                        env={**os.environ, 'failure': failure}, cwd=folder, text=True,
                                        stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=10)
                success = failure in ('once', 'late')
                self.assertEqual(result.returncode, 0 if success else 7, result.stdout)
                channels = ['registry/picture:main', 'registry/game:main'] if success else []
                tags = [game] * attempts + [picture] if failure == 'late' else [game] + [picture] * attempts
                self.assertEqual((Path(folder) / 'pushes').read_text().splitlines(), tags + channels)
                waits = Path(folder) / 'waits'
                self.assertEqual(waits.read_text().splitlines() if waits.exists() else [], ['5', '15', '30', '60'][:attempts - 1])
                self.assertEqual((Path(folder) / 'output').exists(), success)

    def test_the_pet_picture_renderer_is_checked_before_either_package_is_published(self):
        workflow = (ROOT / '.github/workflows/game-container.yml').read_text(encoding='utf-8')
        built = self.step_running(workflow, 'docker buildx build', '--target pet-picture')
        drawn = self.step_running(workflow, 'docker run', 'BUNDLE_URL=http://127.0.0.1:18080/api/native-application/')
        publish = self.step_running(workflow, 'docker push')
        # Its own package, named as the game's is and labelled with this repository, so that it belongs to it.
        self.assertIn('picture="ghcr.io/${GITHUB_REPOSITORY_OWNER,,}/reframed-pet-picture"', workflow)
        self.assertIn('--target pet-picture', built)
        renderer = (ROOT / 'Dockerfile').read_text(encoding='utf-8').split(' AS pet-picture\n', 1)[1].split('\nFROM ', 1)[0]
        setup, files = renderer.split('WORKDIR /app\n')
        self.assertIn('mkdir -p /app /pictures /cache', setup)
        self.assertIn('chown petz:petz /pictures /cache', setup)
        self.assertIn('COPY web/ web/', files)
        self.assertIn('USER 10001:10001', files)
        self.assertIn('--label "org.opencontainers.image.source=https://github.com/$GITHUB_REPOSITORY"', built)
        # Its hosted check runs as the browser checks do, against the production image, and gates publication.
        self.assertIn("\n        if: ${{ !cancelled() && steps.ready.outcome == 'success' && env.CHECK_PET_PICTURE == 'true' }}\n", drawn)
        self.assertNotIn('continue-on-error', drawn)
        self.assertIn('BUNDLE_URL=http://127.0.0.1:18080/api/native-application/', drawn)
        self.assertLess(workflow.index(built), workflow.index(drawn))
        self.assertLess(workflow.index(drawn), workflow.index(publish))

    def test_pull_request_scope_skips_the_image_job_only_for_paths_that_cannot_reach_it(self):
        needed = pr_image_scope.image_tests()
        # What the image job runs, and what those files import (also the launch guard the tests package installs).
        for path in ('tests/babyz/test_installed_picture_frames.py', 'tests/babyz/room_fixture.py',
                     'tests/petz/check_native_cursor_browser.py', 'tests/petz/check_browser_mobile_webkit.py',
                     'tests/petz/browser_packet_cache_probe.py', 'tests/petz/native_manual_close.py',
                     'tests/shared/test_help_resources.py', 'tests/petz/browser-help-find.test.mjs',
                     'tests/petz/browser-local-files.test.mjs', 'tests/petz/browser-container-form.test.mjs',
                     'tests/petz/rehoming-bundle.test.mjs', 'tests/petz/rehoming-install-fixture.mjs',
                     'tests/__init__.py', 'tests/petz/__init__.py', 'tests/shared/browser_launch_guard.py'):
            self.assertIn(path, needed)
        self.assertTrue(all((ROOT / path).is_file() for path in needed))
        workflow = (ROOT / pr_image_scope.IMAGE_WORKFLOW).read_text(encoding='utf-8')
        checkout = re.search(r'sparse-checkout: \|\n((?:            [^\n]+\n)+)', workflow)[1].split()
        self.assertNotIn('tests', checkout)
        for name in needed:
            path = PurePosixPath(name)
            self.assertTrue(any(path.is_relative_to(folder) or PurePosixPath(folder).is_relative_to(path.parent)
                                for folder in checkout), f'Container checkout omits {name}')
        for path in ('web/petz/app.js', 'web/content/changelog/2026-11-22.json', 'server/shared/server.py', 'deploy/smoke.py', 'tools/petz/assets/tree.py',
                     'resources/oddballz/index.json', 'wasm/native-kernels.wat', 'Dockerfile', '.dockerignore', '.gitattributes', 'compose.yaml',
                     'package.json', 'package-lock.json', 'LICENSE', '.github/workflows/game-build.yml', '.github/workflows/game-container.yml',
                     '.github/workflows/a-new-workflow.yml', 'a-new-root-file.toml', 'tests/petz/check_browser_mobile_webkit.py',
                     'tests/shared/browser_launch_guard.py'):
            self.assertEqual(pr_image_scope.affects_image([path], needed), path)
            self.assertEqual(pr_image_scope.affects_image(['tests/shared/test_changelog.py', path, 'AGENTS.md'], needed), path)
        # Release-only inputs skip the PR container job because game-container.yml never reads them,
        # but still trigger scheduled publication so desktop releases and announcements ship.
        for path in ('.github/workflows/desktop-release.yml', 'desktop/src/main.rs',
                     'resources/petz/voice/notices/README.txt', 'tools/shared/publish_changelog_discord.py',
                     'tools/shared/prepare_desktop.py'):
            self.assertIsNone(pr_image_scope.affects_image([path], needed), path)
            self.assertEqual(pr_image_scope.affects_image([path], needed, include_release_only=True), path, path)
        unrelated = ['tests/shared/test_changelog.py', 'tests/shared/test_production_image_inputs.py', 'tests/petz/a-new.test.mjs',
                     'tests/shared/build-web-release.test.mjs', 'tests/petz/test_asset_checkout_bytes.py',
                     'tests/petz/test_server_runtime_assets.py', 'tests/petz/test_runtime_config.py',
                     'tests/oddballz/check_browser_oddballz_playpen.py', 'docs/README.md', 'docs/petz/pets/README.md',
                     '.github/wiki/build_wiki.py', '.github/ISSUE_TEMPLATE/bug_report.yml',
                     *pr_image_scope.UNRELATED, *pr_image_scope.UNRELATED_WORKFLOWS]
        self.assertIsNone(pr_image_scope.affects_image(unrelated, needed))
        self.assertIsNone(pr_image_scope.affects_image(unrelated, needed, include_release_only=True))
        self.assertIn('.github/dependabot.yml', pr_image_scope.UNRELATED)
        # Every other workflow is named: a new one is not taken for unrelated.
        self.assertEqual(sorted(['.github/workflows/game-build.yml', '.github/workflows/desktop-release.yml',
                                 pr_image_scope.IMAGE_WORKFLOW, *pr_image_scope.UNRELATED_WORKFLOWS]),
                         sorted('.github/workflows/' + path.name for path in (ROOT / '.github/workflows').iterdir()))

    def test_pr_source_and_image_sections_scope_each_area_and_fail_closed(self):
        # Single-game PRs run only their own unit test and container sections.
        petz_src = pr_image_scope.source_sections(['web/petz/app.js'])
        self.assertEqual(petz_src, {
            'shared': False, 'petz': True, 'oddballz': False, 'babyz': False,
            'wasm': False, 'fflate': False, 'release': True, 'package': True,
        })
        self.assertEqual(pr_image_scope.image_sections(['web/petz/app.js'], set()), {
            'petz': True, 'oddballz': False, 'babyz': False, 'pet_picture': True,
        })
        oddballz_src = pr_image_scope.source_sections(['web/oddballz/app.js'])
        self.assertEqual(oddballz_src, {
            'shared': False, 'petz': False, 'oddballz': True, 'babyz': False,
            'wasm': False, 'fflate': False, 'release': True, 'package': True,
        })
        self.assertEqual(pr_image_scope.image_sections(['web/oddballz/app.js'], set()), {
            'petz': False, 'oddballz': True, 'babyz': False, 'pet_picture': False,
        })
        babyz_src = pr_image_scope.source_sections([
            'web/babyz/classic-ui.mjs', 'server/shared/babyz_house.py',
            'web/shared/browser-babyz-desktop.js', 'tests/babyz/classic-ui.test.mjs',
            'tests/shared/required-component-suites.txt',
        ])
        self.assertEqual(babyz_src, {
            'shared': True, 'petz': False, 'oddballz': False, 'babyz': True,
            'wasm': False, 'fflate': False, 'release': True, 'package': True,
        })
        self.assertEqual(pr_image_scope.image_sections(['web/babyz/classic-ui.mjs', 'server/shared/babyz_house.py'], set()), {
            'petz': False, 'oddballz': False, 'babyz': True, 'pet_picture': False,
        })
        # Pet-picture-only PRs skip browser runners and game rebuilds in the container check.
        self.assertEqual(pr_image_scope.image_sections(['tools/petz/pet_picture/service.mjs'], set()), {
            'petz': False, 'oddballz': False, 'babyz': False, 'pet_picture': True,
        })
        # Desktop Rust and editor files outside the source checkout skip source unit tests completely.
        self.assertFalse(pr_image_scope.needs_source_checks(['desktop/src/main.rs', 'desktop/Cargo.toml']))
        self.assertFalse(pr_image_scope.needs_source_checks(['desktop/src/editor-assets.js', 'desktop/tests/editor-assets.test.mjs']))
        self.assertFalse(pr_image_scope.needs_source_checks(['resources/petz/index.json']))
        self.assertTrue(pr_image_scope.needs_source_checks(['desktop/src/prepare-update.js']))
        self.assertTrue(pr_image_scope.needs_source_checks(['desktop/tauri.conf.json']))
        # WASM and fflate checks run only when their own inputs or package manifests change.
        self.assertTrue(pr_image_scope.source_sections(['wasm/native-wasm-kernels.ts'])['wasm'])
        self.assertFalse(pr_image_scope.source_sections(['wasm/native-wasm-kernels.ts'])['fflate'])
        self.assertTrue(pr_image_scope.source_sections(['web/vendor/fflate.js'])['fflate'])
        # Shared and unknown files fail closed across all sections.
        self.assertTrue(all(pr_image_scope.source_sections(['package-lock.json']).values()))
        self.assertTrue(all(pr_image_scope.source_sections(['a-new-root-file.toml']).values()))
        self.assertTrue(all(pr_image_scope.image_sections(['Dockerfile'], set()).values()))
        self.assertTrue(all(pr_image_scope.image_sections(['web/shared/browser-i18n.js'], set()).values()))
        self.assertTrue(all(pr_image_scope.image_sections(None).values()))

    def test_image_scope_tracks_deleted_checks_and_imports_without_selecting_unrelated_deletions(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            workflow = root / pr_image_scope.IMAGE_WORKFLOW
            workflow.parent.mkdir(parents=True)
            workflow.write_text('run: python -m unittest tests.entry tests.removed deploy.test_direct\n'
                                'run: python -m tests.babyz.check_rebuilt\n'
                                'run: python deploy/probe.py\n'
                                'run: node --test tests/fixture.js\n', encoding='utf-8')
            tests = root / 'tests'
            tests.mkdir()
            (tests / 'entry.py').write_text('from .helper import probe\n', encoding='utf-8')
            (tests / 'helper.py').write_text('from . import removed_dependency\n', encoding='utf-8')
            (tests / 'fixture.js').write_text('import "./removed-fixture.js";\n', encoding='utf-8')
            deploy = root / 'deploy'
            deploy.mkdir()
            (deploy / 'probe.py').write_text('from .helper import probe\n', encoding='utf-8')
            (deploy / 'helper.py').write_text('from deploy.test_support import sample\n', encoding='utf-8')
            removed = {'tests/removed.py', 'tests/removed_dependency.py', 'tests/removed-fixture.js',
                       'deploy/test_direct.py', 'deploy/test_support.py', 'tests/babyz/test_installed_removed.py'}
            changes = removed | {'tests/unrelated.py', 'deploy/test_unrelated.py'}
            needed = pr_image_scope.image_tests(root, changes)
            self.assertEqual(changes & needed, removed)
            for path in changes:
                self.assertEqual(pr_image_scope.affects_image([path], needed), path if path in removed else None)
            with mock.patch.object(pr_image_scope, 'image_tests', side_effect=AssertionError('Unexpected test scan')):
                self.assertEqual(pr_image_scope.affects_image([*changes, 'web/petz/app.js']), 'web/petz/app.js')

    def test_image_scope_follows_commonjs_helpers_and_binary_fixture_urls(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            workflow = root / pr_image_scope.IMAGE_WORKFLOW
            workflow.parent.mkdir(parents=True)
            workflow.write_text("run: node tests/probe.cjs\n", encoding="utf-8")
            tests = root / "tests"
            (tests / "helpers").mkdir(parents=True)
            (tests / "probe.cjs").write_text("require('./helpers');", encoding="utf-8")
            (tests / "helpers/index.js").write_text("import('../worker.mjs?rev=2');", encoding="utf-8")
            (tests / "worker.mjs").write_text("new URL('./palette.bin', import.meta.url);", encoding="utf-8")
            binary = tests / "palette.bin"
            binary.write_bytes(b'\xff\xfe')
            self.assertIn("tests/palette.bin", pr_image_scope.image_tests(root))
            binary.unlink()
            paths = {"tests/palette.bin", "tests/unrelated.bin"}
            self.assertEqual(paths & pr_image_scope.image_tests(root, paths), {"tests/palette.bin"})

    def test_deployment_unit_suites_run_in_source_without_requesting_an_image(self):
        workflow = (ROOT / '.github/workflows/game-build.yml').read_text(encoding='utf-8')
        source_steps = workflow.split('  image:\n', 1)[0]
        scheduled = set(source_ci_unittest_selectors(source_steps))
        needed = pr_image_scope.image_tests()
        for suite in (ROOT / 'deploy').glob('test_*.py'):
            with self.subTest(suite=suite.name):
                self.assertIn('deploy.' + suite.stem, scheduled)
                path = 'deploy/' + suite.name
                if path not in needed:
                    self.assertIsNone(pr_image_scope.affects_image([path], needed))

    def test_image_scope_reports_changed_paths_and_fails_closed_without_comparison(self):
        base, head = 'a' * 40, 'b' * 40

        def status_listing(*entries):
            chunks = []
            for entry in entries:
                status, path = entry if isinstance(entry, tuple) else ('M', entry)
                chunks.extend((status, path))
            return ('\0'.join(chunks) + '\0').encode('utf-8') if chunks else b''

        with tempfile.TemporaryDirectory() as temp:
            event, output = Path(temp) / 'event.json', Path(temp) / 'output'
            def answer(payload, listing=b'', error=None):
                event.write_text(json.dumps(payload), encoding='utf-8'); output.write_text('', encoding='utf-8')
                with mock.patch.dict(os.environ, {'GITHUB_OUTPUT': str(output)}), contextlib.redirect_stdout(io.StringIO()), \
                     mock.patch.object(pr_image_scope.subprocess, 'check_output', side_effect=error, return_value=listing) as git:
                    self.assertEqual(pr_image_scope.main(['--event', str(event)]), 0)
                parsed = dict(line.split('=', 1) for line in output.read_text(encoding='utf-8').splitlines() if '=' in line)
                return parsed, git
            request = {'pull_request': {'base': {'sha': base}, 'head': {'sha': head}}}
            out, _ = answer(request, status_listing('README.md', 'docs/project/plan.md'))
            self.assertEqual((out['image'], out['source_checks'], out.get('docs_only'), out['wiki_links']),
                             ('false', 'false', 'true', 'false'))
            for wiki in ('.github/wiki/build_wiki.py', '.github/wiki/test_build_wiki.py'):
                out, _ = answer(request, status_listing(wiki, 'docs/setup/wiki.md'))
                self.assertEqual((out['image'], out['source_checks'], out.get('docs_only')), ('false', 'false', 'true'))
                out, _ = answer(request, status_listing(wiki, 'web/petz/app.js'))
                self.assertEqual((out['image'], out['source_checks'], out['run_petz'], out['run_oddballz']),
                                 ('true', 'true', 'true', 'false'))
            for other in ('tests/shared/test_changelog.py', 'docs/tools/check.py', '.github/wiki/publish.sh'):
                out, _ = answer(request, status_listing('docs/project.md', other))
                self.assertEqual(out['image'], 'false')
                self.assertNotIn('docs_only', out)
            nursery = status_listing('tools/babyz/nursery_browser.py', 'tools/babyz/pose_lines.py',
                                     'tools/babyz/pose_tears.py', 'tools/babyz/diaper_genie.py',
                                     'tests/babyz/test_nursery_inventory.py')
            for tool in ('test_migration_inventory.py', 'ci_unittest.py', 'node-component-skips.mjs', 'required-node-test.mjs'):
                out, _ = answer(request, status_listing('tools/shared/' + tool))
                self.assertEqual((out['image'], out['run_shared'], out['run_petz']), ('false', 'true', 'false'))
                out, _ = answer(request, status_listing('tools/shared/' + tool, 'tools/shared/http_brotli.mjs'))
                self.assertEqual(out['image'], 'true')
            out, _ = answer(request, nursery)
            self.assertEqual((out['image'], out['run_babyz'], out['run_petz'], out['image_babyz'], out['image_petz']),
                             ('true', 'true', 'false', 'true', 'false'))
            for runtime in ('tools/babyz/assets/build.py', 'resources/babyz/index.json', 'web/babyz/house-travel.mjs',
                            'tests/babyz/check_built_house.py'):
                out, _ = answer(request, status_listing(runtime))
                self.assertEqual((out['image'], out['image_babyz'], out['image_petz']), ('true', 'true', 'false'))
            # Deleting a tracked file without modifying docs triggers the source wiki link check.
            out, _ = answer(request, status_listing(('D', 'web/petz/removed.js')))
            self.assertEqual((out['wiki_links'], out['image'], out['run_petz']), ('true', 'true', 'true'))
            out, _ = answer(request, status_listing(('D', 'web/petz/removed.js'), ('M', 'docs/README.md')))
            self.assertEqual(out['wiki_links'], 'false')
            # Adding a new test file triggers shared manifest/inventory checks alongside its game.
            out, _ = answer(request, status_listing(('A', 'tests/petz/new-feature.test.mjs')))
            self.assertEqual((out['run_shared'], out['run_petz'], out['run_oddballz']), ('true', 'true', 'false'))
            out, _ = answer(request, status_listing(('M', 'tests/petz/existing.test.mjs')))
            self.assertEqual((out['run_shared'], out['run_petz'], out['run_oddballz']), ('false', 'true', 'false'))
            out, git = answer(request, status_listing('tests/shared/test_changelog.py', '.github/dependabot.yml'))
            self.assertEqual((out['image'], out['run_shared'], out['run_petz'], out['wiki_links']), ('false', 'true', 'false', 'false'))
            self.assertEqual(git.call_args.args[0], ['git', 'diff', '--name-status', '--no-renames', '-z', base + '...' + head, '--'])
            self.assertEqual(answer(request, status_listing('tests/shared/test_changelog.py', 'web/petz/app.js'))[0]['image'], 'true')
            self.assertEqual(answer(request, b'')[0]['image'], 'false')
            self.assertEqual(answer(request, error=subprocess.CalledProcessError(128, 'git'))[0]['image'], 'true')
            out, git = answer({'pull_request': {'base': {'sha': 'main'}, 'head': {'sha': head}}})
            self.assertEqual(out['image'], 'true'); git.assert_not_called()
            push = {'ref': 'refs/heads/main', 'before': base, 'after': head}
            with mock.patch.object(pr_image_scope, 'image_tests', side_effect=AssertionError('Unexpected test scan')):
                out, git = answer(push, status_listing('docs/project.md'))
            self.assertEqual((out['image'], out.get('docs_only')), ('false', 'true'))
            self.assertEqual(git.call_args.args[0], ['git', 'diff', '--name-status', '--no-renames', '-z', base + '..' + head, '--'])
            self.assertEqual(answer(push, status_listing('docs/project.md', 'web/petz/app.js'))[0]['image'], 'true')
            self.assertEqual(answer(push, b'')[0]['image'], 'false')
            self.assertEqual(answer(push, error=subprocess.CalledProcessError(128, 'git'))[0]['image'], 'true')
            for event_payload in ({'ref': 'main', 'inputs': {}}, dict(push, ref='refs/tags/v1.0.0'),
                                  dict(push, before='0' * 40), {'before': base, 'after': head}):
                with self.subTest(event=event_payload):
                    out, git = answer(event_payload)
                    self.assertEqual(out['image'], 'true')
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

    def test_source_checkout_defers_engine_files_until_after_pr_selection(self):
        root, git, commit = self.git_history()
        workflow = (ROOT / '.github/workflows/game-build.yml').read_text()
        job = workflow.split('  source:\n', 1)[1].split('      - uses: actions/setup-node', 1)[0]
        patterns = re.findall(r'sparse-checkout: \|\n((?:            [^\n]+\n)+)', job)
        self.assertEqual(len(patterns), 2)
        self.assertIn("if: (github.event_name != 'pull_request' && github.event_name != 'schedule') || steps.checkout_scope.outputs.skip_checkout != 'true'", job)
        selection = [
            'tools/shared/check_changelog.py', 'tools/shared/pr_image_scope.py',
            'server/__init__.py', 'server/shared/__init__.py', 'server/shared/changelog.py',
            'web/content/changelog/2026-01-01.json', 'web/oddballz/content/changelog/2026-01-01.json',
        ]
        engine = ['Dockerfile', 'server/petz/assets.py', 'wasm/kernel.ts', 'web/petz/app.js', 'web/oddballz/app.js']
        engine.extend(['desktop/src/prepare-update.js', 'desktop/tauri.conf.json', 'desktop/petz.conf.json', 'desktop/oddballz.conf.json',
                       '.github/workflows/game-container.yml', 'deploy/check_browser.py', 'tests/shared/browser_launch_guard.py'])
        assets = 'resources/petz/index.json'
        files = dict.fromkeys([*selection, *engine, assets], 'fixture')
        script = 'tools/shared/pr_image_scope.py'
        files[script] = (ROOT / script).read_text(encoding='utf-8')
        base = commit('Seed both checkouts', files)
        head = commit('Update guide', {'docs/guide.md': 'Guide'})
        desktop_head = commit('Update desktop Rust', {'desktop/src/main.rs': 'fn main() {}'})
        for index, block in enumerate(patterns):
            git('sparse-checkout', 'set', '--no-cone', *block.split())
            for path in selection:
                self.assertTrue((root / path).is_file(), path)
            for path in engine:
                self.assertEqual((root / path).is_file(), index == 1, path)
            self.assertFalse((root / assets).exists())
            if index == 0:
                event = root / 'event.json'
                for previous, current, expected in [(base, head, 'true'), (head, desktop_head, 'true'),
                                                     (base, base, 'false'), ('f' * 40, head, 'false')]:
                    event.write_text(json.dumps({'pull_request': {
                        'base': {'sha': previous}, 'head': {'sha': current}}}), encoding='utf-8')
                    result = subprocess.run([sys.executable, '-B', script, '--event', str(event), '--checkout-only'],
                                            cwd=root, capture_output=True, text=True, check=True, timeout=10)
                    self.assertEqual(result.stdout.strip(), expected)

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

    def test_schedule_scope_compares_against_the_newest_published_desktop_tag(self):
        root, git, commit = self.git_history()
        doc, runtime, unrelated_test = 'docs/project.md', 'web/petz/app.js', 'tests/shared/test_changelog.py'
        first = commit('Initial commit', {doc: 'v1\n', runtime: 'r1\n', unrelated_test: 't1\n',
                                          'tools/shared/pr_image_scope.py': (ROOT / 'tools/shared/pr_image_scope.py').read_text(encoding='utf-8')})
        schedule = {'schedule': '0 */8 * * *'}
        event = Path(self.enterContext(tempfile.TemporaryDirectory())) / 'schedule-event.json'
        event.write_text(json.dumps(schedule), encoding='utf-8')

        def checkout_only():
            result = subprocess.run([sys.executable, '-B', 'tools/shared/pr_image_scope.py', '--event', str(event), '--checkout-only'],
                                    cwd=root, capture_output=True, text=True, check=True, timeout=10)
            return result.stdout.strip()

        # Without any desktop-<sha> release tag, a scheduled run fails closed and publishes.
        self.assertIsNone(pr_image_scope.changed_paths(schedule, root=root))
        self.assertEqual(checkout_only(), 'false')
        # A mismatched tag name does not count as a published release for this commit.
        git('tag', 'desktop-' + '0' * 40, first)
        self.assertIsNone(pr_image_scope.changed_paths(schedule, root=root))
        git('tag', 'desktop-' + first, first)
        self.assertEqual(pr_image_scope.changed_paths(schedule, root=root), [])
        self.assertEqual(checkout_only(), 'true')
        # Docs-only change after publication still skips checkout and image publication.
        docs_commit = commit('Update docs', {doc: 'v2\n'})
        self.assertEqual(pr_image_scope.changed_paths(schedule, root=root), [doc])
        self.assertEqual(checkout_only(), 'true')
        # Unrelated test file forces engine checkout so image_tests() can inspect it, then skips publication.
        commit('Update unrelated test', {unrelated_test: 't2\n'})
        self.assertCountEqual(pr_image_scope.changed_paths(schedule, root=root), [doc, unrelated_test])
        self.assertEqual(checkout_only(), 'false')
        # Image-affecting change after the last published release triggers a full build and publish.
        code_commit = commit('Update runtime', {runtime: 'r2\n'})
        self.assertCountEqual(pr_image_scope.changed_paths(schedule, root=root), [doc, unrelated_test, runtime])
        self.assertEqual(pr_image_scope.affects_image(pr_image_scope.changed_paths(schedule, root=root), set()), runtime)
        self.assertEqual(checkout_only(), 'false')
        # Once published, the newer desktop-<sha> tag becomes the baseline (annotated tags also peel cleanly).
        git('tag', '-a', '-m', 'release', 'desktop-' + code_commit, code_commit)
        self.assertEqual(pr_image_scope.changed_paths(schedule, root=root), [])
        self.assertEqual(checkout_only(), 'true')
        # A subsequent docs-only commit compares only against code_commit, not the older first tag.
        commit('Docs after second publish', {doc: 'v3\n'})
        self.assertEqual(pr_image_scope.changed_paths(schedule, root=root), [doc])
        self.assertEqual(checkout_only(), 'true')
        # A release-only desktop change after publication still triggers the scheduled build and desktop release.
        commit('Update desktop shell', {'desktop/src/main.rs': 'fn main() {}\n'})
        self.assertEqual(checkout_only(), 'false')
        self.assertEqual(
            pr_image_scope.affects_image(pr_image_scope.changed_paths(schedule, root=root), set(), include_release_only=True),
            'desktop/src/main.rs',
        )
        self.assertNotEqual(docs_commit, code_commit)

    @unittest.skipUnless(shutil.which('bash'), 'The channel selection step runs in Bash')
    def test_container_channel_selection_accepts_schedule_without_repository_default_branch(self):
        workflow = (ROOT / '.github/workflows/game-container.yml').read_text(encoding='utf-8')
        script = self.step_running(workflow, 'PRODUCTION_CHANNEL=').split('        run: |\n', 1)[1]
        sha = 'a' * 40
        cases = [
            ({'GITHUB_EVENT_NAME': 'schedule', 'GITHUB_REF': 'refs/heads/main', 'DEFAULT_BRANCH': ''}, 0, 'main'),
            ({'GITHUB_EVENT_NAME': 'workflow_dispatch', 'GITHUB_REF': 'refs/heads/main', 'DEFAULT_BRANCH': 'main'}, 0, 'main'),
            ({'GITHUB_EVENT_NAME': 'push', 'GITHUB_REF': 'refs/tags/v1.2.3-rc.1', 'DEFAULT_BRANCH': 'main'}, 0, 'v1.2.3-rc.1'),
            ({'GITHUB_EVENT_NAME': 'workflow_dispatch', 'GITHUB_REF': 'refs/heads/feature', 'DEFAULT_BRANCH': 'main'}, 1, None),
            ({'GITHUB_EVENT_NAME': 'workflow_dispatch', 'GITHUB_REF': 'refs/heads/main', 'DEFAULT_BRANCH': ''}, 1, None),
        ]
        for extra, code, expected in cases:
            with self.subTest(extra=extra), tempfile.TemporaryDirectory() as folder:
                out = Path(folder) / 'github_env'
                env = {**os.environ, 'GITHUB_REPOSITORY_OWNER': 'PetzReframed', 'GITHUB_SHA': sha,
                       'GITHUB_ENV': str(out), **extra}
                result = subprocess.run(['bash', '--noprofile', '--norc', '-c', script],
                                        env=env, text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=10)
                self.assertEqual(result.returncode, code, result.stdout)
                if expected is not None:
                    self.assertIn(f'PRODUCTION_CHANNEL={expected}\n', out.read_text(encoding='utf-8'))

    @unittest.skipUnless(shutil.which('bash'), 'The Manual: Publish ref guard runs in Bash')
    def test_manual_publish_ref_guard_allows_only_default_branch_or_release_tags(self):
        workflow = (ROOT / '.github/workflows/publish.yml').read_text(encoding='utf-8')
        script = self.step_running(workflow, 'Manual: Publish can only run').split('        run: |\n', 1)[1]
        cases = [
            ({'GITHUB_REF': 'refs/heads/main', 'DEFAULT_BRANCH': 'main'}, 0),
            ({'GITHUB_REF': 'refs/tags/v1.2.3', 'DEFAULT_BRANCH': 'main'}, 0),
            ({'GITHUB_REF': 'refs/tags/v1.2.3-rc.1', 'DEFAULT_BRANCH': 'main'}, 0),
            ({'GITHUB_REF': 'refs/heads/feature', 'DEFAULT_BRANCH': 'main'}, 1),
            ({'GITHUB_REF': 'refs/heads/main', 'DEFAULT_BRANCH': ''}, 1),
            ({'GITHUB_REF': 'refs/tags/v1.2', 'DEFAULT_BRANCH': 'main'}, 1),
            ({'GITHUB_REF': 'refs/tags/desktop-' + 'a' * 40, 'DEFAULT_BRANCH': 'main'}, 1),
            ({'GITHUB_REF': 'refs/tags/v1.0.0-' + 'a' * 125, 'DEFAULT_BRANCH': 'main'}, 1),
        ]
        for extra, expected in cases:
            with self.subTest(extra=extra):
                result = subprocess.run(['bash', '--noprofile', '--norc', '-c', script],
                                        env={**os.environ, **extra}, text=True,
                                        stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=10)
                self.assertEqual(result.returncode, expected, result.stdout)

    def test_workflows_pin_third_party_actions_with_version_comments(self):
        for path in sorted((ROOT / '.github/workflows').glob('*.yml')):
            text = path.read_text(encoding='utf-8')
            for uses in re.findall(r'(?m)^\s*(?:- )?uses:\s*([^\n]+)$', text):
                if uses.startswith('./'):
                    continue
                with self.subTest(workflow=path.name, uses=uses):
                    self.assertRegex(uses, r'^[A-Za-z0-9_.-]+/[A-Za-z0-9_./-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$')
            for lineno, line in enumerate(text.splitlines(), 1):
                with self.subTest(workflow=path.name, line=lineno):
                    self.assertNotRegex(line, r'^\s*if:\s+(?:&\w+\s+)?!', 'Unquoted YAML scalar starting with ! is parsed as a tag')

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

    def test_container_plays_the_exported_house_without_a_source_mount(self):
        workflow = (ROOT / '.github/workflows/game-container.yml').read_text()
        manifest_check = workflow.index('checkBabyzManifest')
        export = workflow.index('--babyz-house "$READY_WORK/babyz/house" --babyz-bundle "$READY_WORK/babyz/bundle"')
        compress = workflow.index('--kind babyz-bundle --root "$READY_WORK/context/assets/babyz/bundle"')
        build = workflow.index(self.step_running(workflow, 'docker buildx build', '--build-context'))
        self.assertLess(manifest_check, export)
        self.assertLess(export, compress)
        self.assertLess(compress, build)
        run = workflow[build:workflow.index('docker push')]
        self.assertNotIn('BABYZ_HOUSE_DIR=', run)
        self.assertNotIn('src=$READY_WORK/babyz/', run)
        disabled = run.index('PETZ_GAME_CHOOSER=true -e BABYZ_ENABLED=false')
        default_on = run.index('start_image -e PETZ_GAME_CHOOSER=true\n')
        self.assertLess(disabled, default_on)
        self.assertIn('/api/babyz/bundle/manifest.json', run[disabled:default_on])
        self.assertIn('babyz-soon', run[disabled:default_on])
        play = run.index('-m tests.babyz.check_built_house --url')
        self.assertLess(default_on, play)
        self.assertIn('http://127.0.0.1:18080/api/babyz/bundle/manifest.json', run[default_on:play])
        self.assertIn('Accept-Encoding: br', run[default_on:play])
        self.assertIn('brotliDecompressSync', run[default_on:play])
        chooser_off = run.index('start_image -e PETZ_GAME_CHOOSER=false\n')
        self.assertLess(play, chooser_off)
        self.assertIn('/api/babyz/bundle/manifest.json', run[chooser_off:])

    def test_private_image_checks_the_retail_oddballz_bundle_in_both_chooser_modes(self):
        workflow = (ROOT / '.github/workflows/game-container.yml').read_text()
        checkout = re.search(r'sparse-checkout:\s*\|\n((?:[ ]{12}[^\n]*\n)+)', workflow)[1].split()
        self.assertTrue({'resources/oddballz', 'resources/shared', 'server'} <= set(checkout))
        bundle_lines = [line for line in workflow.splitlines() if '-m tools.oddballz.assets bundle' in line]
        self.assertEqual(len(bundle_lines), 1)
        self.assertRegex(bundle_lines[0], r'-m tools\.oddballz\.assets bundle --include-food --out "\$\w+(?:/oddballz)?"$')
        package = workflow.index('-m tools.oddballz.assets bundle --include-food')
        export = workflow.index('--oddballz-bundle "$READY_WORK/oddballz"')
        image = workflow.index(self.step_running(workflow, 'docker buildx build', '--build-context'))
        enabled = workflow.index('--mode enabled\n')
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
        browsers = workflow[enabled:disabled]
        self.assertIn('for browser in chromium firefox; do', browsers)
        self.assertIn('--mode enabled --browser-only --browser-name "$browser"', browsers)
        self.assertIn('if (( failed )); then exit 1; fi', browsers)
        self.assertEqual(workflow.count('--mode enabled\n'), 1)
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
        # The workflow publishes the package compose.yaml pulls; its name does not follow the repository's. The pet
        # picture renderer's package is the only other one.
        self.assertIn('image="ghcr.io/${GITHUB_REPOSITORY_OWNER,,}/reframed"', workflow)
        self.assertEqual(re.findall(r'ghcr\.io/\$\{GITHUB_REPOSITORY_OWNER,,\}/([a-z-]+)', workflow), ['reframed', 'reframed-pet-picture'])
        self.assertIn('image: ${PETZ_IMAGE:-ghcr.io/petzreframed/reframed:main}', (ROOT / 'compose.yaml').read_text())
        # The committed named asset tree is built into the files the export reads (docs formats/asset-layout.md).
        self.assertIn("(root/'index.json').is_file()", workflow)
        tree = workflow.index('-m tools.petz.assets build --out "$READY_WORK/built-assets"')
        self.assertIn('-m server.petz.runtime_assets --assets-dir "$READY_WORK/built-assets"', workflow)
        export = workflow.index('-m server.petz.runtime_assets')
        compress = workflow.index('-m tools.shared.prepare_http_compression')
        runtime_command = self.step_running(workflow, 'docker buildx build', '--target runtime')
        runtime_step = workflow.index(runtime_command)
        build_command = self.step_running(workflow, 'docker buildx build', '--build-context')
        build = workflow.index(build_command)
        self.assertLess(runtime_step, workflow.index('docker pull "$BROWSER_IMAGE"'))
        self.assertLess(runtime_step, tree)
        smoke = workflow.index('deploy/smoke.py')
        worker = workflow.index('--runtime worker')
        main = workflow.index('--runtime main')
        login = workflow.index('docker login ghcr.io')
        push = workflow.index('docker push')
        self.assertLess(tree, export)
        self.assertLess(export, compress)
        self.assertLess(compress, build)
        # Published images carry brotli beside gzip for the bundle and the help packet; Node makes it. The voice
        # files a browser keeps are not in the image: the server offers them from its own folder (PETZ_VOICE_ENGINE_DIR).
        record_command = self.step_running(workflow, 'docker buildx build', '--target record-tools')
        self.assertIn('--build-arg "PETZ_BUILD_COMMIT=$engine_commit"', record_command)
        self.assertIn('path: ${{ runner.temp }}/http-compression-cache', workflow)
        lines = [line for line in workflow[compress:build].splitlines() if '-m tools.shared.prepare_http_compression' in line]
        self.assertEqual([re.search(r'--kind (\S+)', line)[1] for line in lines], ['bundle', 'help', 'oddballz', 'babyz', 'babyz-bundle'])
        self.assertTrue(all(' --cache ' in line for line in lines), lines)
        self.assertNotIn('resources/petz/voice', workflow)
        self.assertTrue(all(line.rstrip().endswith('--brotli node') for line in lines), lines)
        self.assertLess(workflow.index('actions/setup-node'), compress)
        for check in (smoke, worker, main):
            self.assertLess(build, check)
            self.assertLess(check, login)
        self.assertLess(login, push)
        self.assertIn('--target runtime', runtime_command)
        self.assertIn('--build-arg "PETZ_BUILD_COMMIT=$engine_commit"', runtime_command)
        self.assertNotIn('--build-context', runtime_command)
        self.assertIn('docker run --rm --network none --entrypoint python "$READY_IMAGE-runtime" -m deploy.server --help', runtime_command)
        self.assertLess(build_command.index('engine_commit=$(git rev-parse --verify HEAD^{commit})'),
                        build_command.index('docker buildx build'))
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

    def test_ui_edits_reuse_verified_wasm_layer(self):
        docker = (ROOT / 'Dockerfile').read_text()
        stage = docker.split('AS web-build\n', 1)[1].split('\nFROM ', 1)[0]
        before, after = stage.split('RUN npm run verify:wasm')
        self.assertIn('COPY wasm/ wasm/', before)
        self.assertIn('COPY web/petz/native-wasm-kernels.wasm web/petz/native-wasm-kernels-scalar.wasm web/petz/', before)
        self.assertNotIn('COPY web/ web/', before)
        self.assertIn('COPY web/ web/', after.split('RUN npm run build:web')[0])

    def test_build_context_and_archive_include_every_explicit_local_copy(self):
        docker = (ROOT / 'Dockerfile').read_text()
        rules = [rule.strip() for rule in (ROOT / '.dockerignore').read_text().splitlines()
                 if rule.strip() and not rule.startswith('#')]
        # COPY instructions can span lines. This context starts closed and
        # admits either individual files or whole subtrees with !folder/**.
        self.assertEqual(rules[0], '**')
        for line in docker.replace('\\\n', ' ').splitlines():
            if not line.startswith('COPY ') or '--from=' in line: continue
            for source in line.split()[1:-1]:
                if source.endswith('/'): continue
                self.assertTrue((ROOT / source).is_file(), source)
                self.assertTrue(allowed(source), source)
                last = next(rule for rule in reversed(rules) if fnmatchcase(source, rule.removeprefix('!')))
                self.assertTrue(last.startswith('!'), f'{source} excluded by {last}')
        # Brotli: made and decoded back by Node in the web build and listed by the Python stage; Node decodes the
        # supplied bundle representations before the final image takes them; the help index is checked. No stage
        # reads voice files: the list of the ones a browser keeps comes with petz/ and Compose names their folder.
        self.assertIn('RUN node tools/shared/http_brotli.mjs --root /build/web-release --out /build/web-brotli', docker)
        self.assertIn('--kind engine --root /build/web-release --out /build/web-compression --brotli /build/web-brotli', docker)
        check = docker.split('AS asset-brotli-check', 1)[1].split('\nFROM ', 1)[0]
        for source, sidecars in (('native-application', ''), ('help', '/help'), ('oddballz/bundle', '/oddballz'), ('babyz', '/babyz'), ('babyz/bundle', '/babyz-bundle')):
            self.assertIn(f'--root /check/assets/{source} --out /check/http-compression{sidecars} --verify', check)
        self.assertNotIn('voice', docker)
        self.assertTrue((ROOT / 'server' / 'petz' / 'voice_engine_files.py').is_file() and allowed('server/petz/voice_engine_files.py'))
        self.assertIn('PETZ_VOICE_ENGINE_DIR: /data/voice', (ROOT / 'compose.yaml').read_text())
        self.assertIn('COPY --from=asset-brotli-check', docker.split('AS ready', 1)[1])
        self.assertIn("CompressionIndex(Path('/app/assets/help'), Path('/app/asset-compression/help'), 'help')", docker)
        self.assertIn("CompressionIndex(bundle, Path('/app/asset-compression/babyz-bundle'), 'babyz-bundle')", docker)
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
                     'browser-file-archive-worker.js': "export const decoder=new URL('../vendor/libarchive.wasm',import.meta.url);",
                     'vendor/libarchive.wasm': 'archive fixture', 'vendor/libarchive.LICENSE': 'archive licence',
                     'browser-mod-archive-worker.js': 'export const modWorker=true;',
                     'browser-rehome-network-worker.js': 'export const rehomeWorker=true;',
                     'browser-ballz-pose-worker.js': "import {value} from './shared.js';globalThis.poseWorker=value;",
                     'browser-ballz-draw-worker.js': "import {value} from './shared.js';globalThis.drawWorker=value;",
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
