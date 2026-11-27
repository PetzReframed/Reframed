from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from tools.shared.test_migration_inventory import ROOT, inventory, source_selections


class MigrationInventoryTests(unittest.TestCase):
    def test_full_component_suites_run_once_across_the_source_job_lists(self):
        paths = []
        for name in ('tests/petz/game-build-components.txt', 'tests/shared/required-component-suites.txt'):
            paths.extend((ROOT / name).read_text().splitlines())
        authored = (ROOT / 'tests/oddballz/authored-fixtures-ci.sh').read_text().splitlines()
        paths.extend(line.split()[1] for line in authored if line.startswith('check_whole_file '))
        self.assertCountEqual(paths, set(paths))
        selected = source_selections(ROOT)
        for path in paths:
            with self.subTest(path=path):
                self.assertTrue((ROOT / path).is_file())
                self.assertIn('', selected[path])

    def test_required_reporter_self_test_runs_without_game_resources(self):
        suite = 'tests/petz/required-node-test.test.mjs'
        self.assertIn(suite, (ROOT / 'tests/shared/required-component-suites.txt').read_text().splitlines())
        workflow = (ROOT / '.github/workflows/oddballz-playpen.yml').read_text()
        self.assertNotIn(f"      - '{suite}'", workflow)
        self.assertIn("      - 'tools/shared/required-node-test.mjs'", workflow)
        self.assertNotIn(suite, (ROOT / 'tests/oddballz/oddballz-playpen-ci.sh').read_text())

    def test_chooser_route_tests_run_in_source_only(self):
        suite = 'tests/shared/test_game_chooser.py'
        self.assertIn('', source_selections(ROOT)[suite])
        workflow = (ROOT / '.github/workflows/oddballz-playpen.yml').read_text()
        self.assertNotIn(f"      - '{suite}'", workflow)
        retail = (ROOT / 'tests/oddballz/oddballz-playpen-ci.sh').read_text()
        self.assertNotIn('tests.shared.test_game_chooser', retail)

    def test_oddballz_browser_exclusions_have_source_coverage(self):
        workflow = (ROOT / '.github/workflows/oddballz-playpen.yml').read_text()
        source = source_selections(ROOT)
        retail = (ROOT / 'tests/oddballz/oddballz-playpen-ci.sh').read_text()
        exclusions = [line.strip().removeprefix("- '!").removesuffix("'") for line in workflow.splitlines()
                      if line.strip().startswith("- '!tests/oddballz/") and line.endswith(".test.mjs'")]
        self.assertIn('tests/oddballz/oddballz-authored-hatching.test.mjs', exclusions)
        for pattern in exclusions:
            matches = [file.relative_to(ROOT).as_posix() for file in ROOT.glob(pattern)]
            self.assertTrue(matches, pattern)
            for path in matches:
                with self.subTest(path=path):
                    self.assertIn('', source[path])
                    self.assertNotIn(path, retail)
                    self.assertNotIn(path, workflow.partition('jobs:')[2])

    def test_babyz_unit_suites_are_covered_when_only_the_hosted_browser_files_trigger_chromium(self):
        selected = source_selections(ROOT)
        workflow = (ROOT / '.github/workflows/babyz-nursery.yml').read_text(encoding='utf-8')
        browser_test = 'tests/babyz/test_hosted_nursery.py'
        self.assertIn(f"      - '{browser_test}'", workflow)
        self.assertIn('run: python -m unittest tests.babyz.test_hosted_nursery', workflow)
        self.assertNotIn('node --test tests/babyz/', workflow)
        for pattern in ('test_*.py', '*.test.mjs'):
            for path in (ROOT / 'tests/babyz').glob(pattern):
                relative = path.relative_to(ROOT).as_posix()
                if relative != browser_test:
                    with self.subTest(path=relative):
                        self.assertIn('', selected.get(relative, set()))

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
      - run: python -m tools.shared.ci_unittest tests.shared.test_desktop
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
