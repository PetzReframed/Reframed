"""The hosted source gate must import without an original installation."""
import os
from pathlib import Path
import shlex
import subprocess
import sys
import tempfile
import unittest

from tests.petz.authored_fixtures import SELECTIONS

ROOT = Path(__file__).resolve().parents[2]


class AssetFreeImportsTests(unittest.TestCase):
    def test_required_fixtures_reject_swallowed_reads_skips_and_expected_failures(self):
        probe_module = """
import os, unittest
from pathlib import Path

class Probe(unittest.TestCase):
    def test_input(self):
        try:
            (Path(os.environ['PETZ_GAME_DIR']) / 'example.bin').read_bytes()
        except OSError:
            pass

    def test_directory(self):
        try:
            list(Path(os.environ['PETZ3_GAME_DIR']).iterdir())
        except OSError:
            pass

    def test_directory_scan(self):
        try:
            with os.scandir(os.environ['PETZ4_GAME_DIR']) as entries:
                list(entries)
        except OSError:
            pass

    @unittest.skip('fixture missing')
    def test_skipped(self):
        pass

    @unittest.expectedFailure
    def test_expected_failure(self):
        self.fail('fixture assertion failed')

"""
        script = """
import sys
from tests.petz import authored_fixtures
sys.path.insert(0, sys.argv[1])
authored_fixtures.SELECTIONS = ['fixture_probe.Probe.' + sys.argv[2]]
raise SystemExit(authored_fixtures.main())
"""
        with tempfile.TemporaryDirectory() as folder:
            Path(folder, 'fixture_probe.py').write_text(probe_module, encoding='utf-8')
            for subdir in ('p3', 'p4', 'p5'):
                Path(folder, subdir).mkdir()
                Path(folder, subdir, 'example.bin').write_bytes(b'fixture')
            for name, diagnostic in [('test_input', 'Unexpected asset access'), ('test_directory', 'Unexpected asset access'),
                                     ('test_directory_scan', 'Unexpected asset access'), ('test_skipped', 'Required fixture skipped'),
                                     ('test_expected_failure', 'Required fixture recorded an expected failure')]:
                with self.subTest(name=name):
                    result = subprocess.run([sys.executable, '-c', script, folder, name], cwd=ROOT,
                                            env={**os.environ, 'PETZ_GAME_DIR': str(Path(folder)/'p5'),
                                                 'PETZ4_GAME_DIR': str(Path(folder)/'p4'), 'PETZ3_GAME_DIR': str(Path(folder)/'p3')},
                                            capture_output=True, text=True, timeout=20)
                    self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
                    self.assertIn(diagnostic, result.stdout + result.stderr)

    def test_workflow_modules_import_with_original_asset_access_blocked(self):
        workflow = (ROOT / '.github/workflows/game-build.yml').read_text(encoding='utf-8')
        commands = [line.strip() for line in workflow.splitlines()
                    if line.strip().startswith(('python -m unittest ', 'python -m tools.shared.ci_unittest '))]
        self.assertTrue(commands)
        selections = [name for command in commands for name in shlex.split(command)[3:]]
        self.assertTrue(selections)
        self.assertIn('python -m tests.petz.authored_fixtures', workflow)
        selections.extend(SELECTIONS)
        script = r"""
import os, pathlib, sys, unittest
root = pathlib.Path.cwd().resolve()
denied = []
def audit(event, args):
    if event != 'open' or not isinstance(args[0], (str, bytes, os.PathLike)):
        return
    path = pathlib.Path(os.fsdecode(args[0])).resolve()
    lower = str(path).replace('\\', '/').lower()
    if (path.suffix.lower() in {'.exe', '.dll', '.pet', '.dog', '.cat', '.env', '.toy'}
        or path.name.lower() == '.env'
        or path.is_relative_to(root / 'resources') or path.is_relative_to(root / 'build' / 'resources')
        or '/others/petz ' in lower):
        denied.append(str(path))
        raise AssertionError('Original/private asset access during CI import: ' + str(path))
sys.addaudithook(audit)
# Prove the guard is active even if an original installation happens to exist.
for forbidden in [root / 'resources/petz/index.json', pathlib.Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe', root / '.env']:
    try:
        forbidden.read_bytes()
    except AssertionError:
        pass
    else:
        raise AssertionError('Asset-read guard was bypassed')
assert len(denied) == 3, denied
denied.clear()
# Match unittest's module, class and method selectors without executing tests.
loader = unittest.TestLoader()
loader.loadTestsFromNames(sys.argv[1:])
assert not loader.errors, "\n".join(loader.errors)
assert not denied, 'Importers attempted original/private asset access: ' + repr(denied)
assert 'tests.petz.check_browser_native_photo' not in sys.modules
print('Loaded', len(sys.argv)-1, 'workflow test selections without original assets')
"""
        with tempfile.TemporaryDirectory() as directory:
            env = {**os.environ, 'PETZ_GAME_DIR':str(Path(directory) / 'missing-original'),
                   'PETZ4_GAME_DIR':str(Path(directory) / 'missing-petz4'),
                   'PETZ_CRASH_REPORTS_ENABLED':'false'}
            result = subprocess.run([sys.executable, '-X', 'utf8', '-c', script, *selections],
                                    cwd=ROOT, env=env, capture_output=True, text=True, timeout=60)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
