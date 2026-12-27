from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from tools.shared.test_migration_inventory import ROOT, inventory, source_selections


class MigrationInventoryTests(unittest.TestCase):
    def test_full_component_suites_run_once_across_the_source_job_lists(self):
        paths = []
        for name in ('tests/shared/component-suites.txt', 'tests/shared/required-component-suites.txt'):
            paths.extend((ROOT / name).read_text().splitlines())
        authored = (ROOT / 'tests/oddballz/authored-fixtures-ci.sh').read_text().splitlines()
        paths.extend(line.split()[1] for line in authored if line.startswith('check_whole_file '))
        self.assertCountEqual(paths, set(paths))
        selected = source_selections(ROOT)
        for path in paths:
            with self.subTest(path=path):
                self.assertTrue((ROOT / path).is_file())
                self.assertIn('', selected[path])

    def test_source_covers_the_browser_and_shared_components(self):
        source = source_selections(ROOT)
        assets = (ROOT / 'tests/petz/asset-suites.txt').read_text().splitlines()
        windows = (ROOT / '.github/workflows/windows-tests.yml').read_text()
        for pattern in ('tests/shared/*.test.mjs', 'tests/petz/browser-*.test.mjs'):
            for path in ROOT.glob(pattern):
                if path.name.endswith('-original.test.mjs'):
                    continue
                relative = path.relative_to(ROOT).as_posix()
                with self.subTest(path=relative):
                    if relative not in assets and relative not in windows.split():
                        self.assertIn('', source[relative], 'Register the whole file in a shared component suite')

    def test_generated_fixtures_do_not_depend_on_retail_or_named_selections(self):
        required = (ROOT / 'tests/shared/required-component-suites.txt').read_text().splitlines()
        for suite in ('tests/petz/required-node-test.test.mjs', 'tests/petz/native-pet-save-deserialization.test.mjs',
                      'tests/petz/browser-rehoming.test.mjs', 'tests/oddballz/oddballz-authored-hatching.test.mjs'):
            self.assertIn(suite, required)
        mixed = (ROOT / 'tests/oddballz/authored-fixtures-ci.sh').read_text(encoding='utf-8')
        for suite in required:
            self.assertNotIn(suite, mixed)
        retail = (ROOT / 'tests/oddballz/asset-suites.txt').read_text(encoding='utf-8')
        self.assertNotIn('tests/petz/required-node-test.test.mjs', retail)
        self.assertNotIn('tests.shared.test_game_chooser', retail)
        self.assertIn('', source_selections(ROOT)['tests/shared/test_game_chooser.py'])

    def test_asset_suites_run_after_their_bundle_build_and_reject_skips(self):
        workflow = (ROOT / '.github/workflows/browser-tests.yml').read_text()
        source = set((ROOT / 'tests/shared/required-component-suites.txt').read_text().splitlines())
        for game, command in [('petz', 'assets build'), ('oddballz', 'assets bundle --include-food')]:
            job = workflow.split(f'\n  {game}:\n')[1].split('\n\n  ', 1)[0]
            manifest = f'tests/{game}/asset-suites.txt'
            self.assertLess(job.index(f'python -m tools.{game}.{command}'), job.index(manifest))
            self.assertIn("REQUIRED_NODE_TEST_NO_SKIPS: '1'", job)
            files = (ROOT / manifest).read_text().splitlines()
            self.assertTrue(files)
            self.assertCountEqual(files, set(files))
            self.assertFalse(source.intersection(files))
            for path in files:
                self.assertTrue(path.startswith(f'tests/{game}/') and (ROOT / path).is_file(), path)
        self.assertNotIn('--test-name-pattern', workflow)

    def test_python_suite_manifests_are_sorted_unique_and_registered(self):
        source = source_selections(ROOT)
        source_manifests = (
            'tests/shared/python-suites.txt',
            'tests/petz/python-suites.txt',
            'tests/oddballz/python-suites.txt',
            'tests/babyz/python-suites.txt',
        )
        asset_manifests = (
            'tests/petz/python-asset-suites.txt',
            'tests/oddballz/python-asset-suites.txt',
        )
        seen_source = []
        for name in (*source_manifests, *asset_manifests):
            lines = [line.strip() for line in (ROOT / name).read_text(encoding='utf-8').splitlines()
                     if line.strip() and not line.strip().startswith('#')]
            with self.subTest(manifest=name):
                self.assertTrue(lines)
                self.assertEqual(lines, sorted(set(lines)))
                for selector in lines:
                    parts = selector.split('.')
                    file_path = ('/'.join(parts[:2]) if parts[0] == 'deploy' else '/'.join(parts[:3])) + '.py'
                    self.assertTrue((ROOT / file_path).is_file(), selector)
                    if name in source_manifests:
                        seen_source.append(selector)
                        member = '.'.join(parts[2:] if parts[0] == 'deploy' else parts[3:])
                        self.assertIn(member, source[file_path], selector)
        self.assertCountEqual(seen_source, set(seen_source))

    def test_shared_and_babyz_modules_run_in_source_or_their_asset_job(self):
        selected = source_selections(ROOT)
        browser = (ROOT / '.github/workflows/browser-tests.yml').read_text(encoding='utf-8')
        image = (ROOT / '.github/workflows/game-container.yml').read_text(encoding='utf-8')
        self.assertIn('python -m unittest tests.babyz.test_hosted_nursery', browser)
        self.assertIn(' -m unittest tests.shared.test_help_resources', image)
        self.assertNotIn('node --test tests/babyz/', browser)
        for pattern in ('tests/shared/test_*.py', 'tests/babyz/test_*.py', 'tests/babyz/*.test.mjs'):
            for path in ROOT.glob(pattern):
                relative = path.relative_to(ROOT).as_posix()
                if relative not in ('tests/babyz/test_hosted_nursery.py', 'tests/shared/test_help_resources.py'):
                    with self.subTest(path=relative):
                        self.assertIn('', selected[relative])

    def test_source_manifest_required_selections_and_separate_browser_probe(self):
        with TemporaryDirectory() as directory:
            root = Path(directory)

            def write(name, text=""):
                path = root / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(text, encoding="utf-8")

            write(".github/workflows/game-build.yml", """jobs:
  source:
    steps:
      - run: python -m tools.shared.ci_unittest --manifest tests/shared/python.txt
      - name: Folded source selection
        run: >-
          python -m unittest
          tests.babyz.test_preview
      - run: |
          python -m unittest tests.shared.test_full tests.babyz.test_nursery
          python -m tools.shared.ci_unittest tests.shared.test_some.Case.one
          python -m tests.petz.authored_fixtures
          bash tests/oddballz/authored-fixtures-ci.sh
          mapfile -t components < tests/petz/components.txt
          node --test "${components[@]}"
          node --test --test-name-pattern="late draw" tests/petz/render.test.js
      - name: Required actor checks
        env:
          REQUIRED_NODE_TEST: '^an actor''s (first|last) draw$'
        run: node --test --test-name-pattern="$REQUIRED_NODE_TEST" tests/petz/render.test.js
      - name: Required egg checks
        env:
          REQUIRED_NODE_TEST: '^a hatched egg$'
        run: node --test --test-name-pattern="${REQUIRED_NODE_TEST}" tests/oddballz/input.test.mjs
  private:
    steps:
      - run: |
          python -m unittest tests.petz.test_private
""")
            write("tests/shared/python.txt", "# desktop tests\ntests.shared.test_desktop\n")
            write("tests/petz/authored_fixtures.py", 'SELECTIONS = ("tests.petz.test_pixels.Binary",)\nraise Exception()')
            write("tests/oddballz/authored-fixtures-ci.sh", "check_fixture 'egg drag' tests/oddballz/input.test.mjs\n"
                  "check_whole_file tests/oddballz/input.test.mjs\n")
            write("tests/petz/components.txt", "tests/petz/render.test.js\n")
            for path in ("petz/test_pixels.py", "petz/test_private.py", "petz/render.test.js",
                         "oddballz/input.test.mjs", "shared/test_full.py", "shared/test_some.py",
                         "shared/check_browser_screen.py", "shared/fixture.py"):
                write("tests/" + path)
            write(".github/workflows/browser.yml", """on:
  pull_request:
    paths: ['tests/petz/check_browser_unused.py']
jobs:
  transactions:
    steps:
      - run: python -B -m tests.shared.check_browser_screen
      - run: >-
          python -B -m
          tests.babyz.check_browser_nursery
  compare:
    steps:
      - name: Optional comparison
        run: |
          # python -m tests.petz.check_browser_unused
          echo python -m tests.petz.check_browser_unused
          docker exec "$CONTAINER" timeout 12m python3 -u tests/shared/check_browser_screen.py
""")
            write("tests/petz/check_browser_unused.py")
            write("tests/babyz/test_nursery.py")
            write("tests/babyz/test_preview.py")
            write("tests/babyz/check_browser_nursery.py")
            write("tests/shared/test_desktop.py")
            result = {path: (state, selections) for _, _, state, path, selections in inventory(root)}
            self.assertEqual(result, {
                "tests/babyz/test_nursery.py": ("whole", []),
                "tests/babyz/test_preview.py": ("whole", []),
                "tests/babyz/check_browser_nursery.py": ("browser", ["browser.yml / transactions"]),
                "tests/shared/test_desktop.py": ("whole", []),
                "tests/petz/test_pixels.py": ("partial", ["Binary"]),
                "tests/petz/test_private.py": ("not-direct", []),
                "tests/petz/render.test.js": ("whole", ["^an actor's (first|last) draw$", "late draw"]),
                "tests/oddballz/input.test.mjs": ("whole", ["^a hatched egg$", "egg drag"]),
                "tests/shared/test_full.py": ("whole", []),
                "tests/shared/test_some.py": ("partial", ["Case.one"]),
                "tests/shared/check_browser_screen.py": ("browser", ["browser.yml / compare", "browser.yml / transactions"]),
                "tests/petz/check_browser_unused.py": ("browser", []),
            })
