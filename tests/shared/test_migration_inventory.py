from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from tools.shared.test_migration_inventory import inventory


class MigrationInventoryTests(unittest.TestCase):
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
      - run: |
          python -m unittest tests.shared.test_full
          python -m tools.shared.ci_unittest tests.shared.test_some.Case.one
          python -m tests.petz.authored_fixtures
          bash tests/oddballz/authored-fixtures-ci.sh
          mapfile -t components < tests/petz/components.txt
          node --test "${components[@]}"
          node --test --test-name-pattern="late draw" tests/petz/render.test.js
  private:
    steps:
      - run: |
          python -m unittest tests.petz.test_private
""")
            write("tests/petz/authored_fixtures.py", 'SELECTIONS = ("tests.petz.test_pixels.Binary",)\nraise Exception()')
            write("tests/oddballz/authored-fixtures-ci.sh", "check_fixture 'egg drag' tests/oddballz/input.test.mjs\n")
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
  compare:
    steps:
      - name: Optional comparison
        run: |
          # python -m tests.petz.check_browser_unused
          echo python -m tests.petz.check_browser_unused
          docker exec "$CONTAINER" timeout 12m python3 -u tests/shared/check_browser_screen.py
""")
            write("tests/petz/check_browser_unused.py")
            result = {path: (state, selections) for _, _, state, path, selections in inventory(root)}
            self.assertEqual(result, {
                "tests/petz/test_pixels.py": ("partial", ["Binary"]),
                "tests/petz/test_private.py": ("not-direct", []),
                "tests/petz/render.test.js": ("whole", ["late draw"]),
                "tests/oddballz/input.test.mjs": ("partial", ["egg drag"]),
                "tests/shared/test_full.py": ("whole", []),
                "tests/shared/test_some.py": ("partial", ["Case.one"]),
                "tests/shared/check_browser_screen.py": ("browser", ["browser.yml / compare", "browser.yml / transactions"]),
                "tests/petz/check_browser_unused.py": ("browser", []),
            })
