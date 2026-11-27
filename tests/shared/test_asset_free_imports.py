"""The hosted source gate must import without an original installation."""
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from tools.shared.test_migration_inventory import source_selections

ROOT = Path(__file__).resolve().parents[2]


class AssetFreeImportsTests(unittest.TestCase):
    def test_required_fixtures_reject_swallowed_reads_skips_and_expected_failures(self):
        probe_module = """
import os, unittest
from pathlib import Path

class Probe(unittest.TestCase):
    def test_local_comparison_files(self):
        for name in ('local/test-pets/sample.pet', 'local/bundle-v2/v1/manifest.json'):
            try:
                Path(name).read_bytes()
            except OSError:
                pass

    def test_configured_inputs(self):
        for key in ('ODDBALLZ_DISK_DIR', 'ODDBALLZ_ESP_DIR', 'ODDBALLZ_BUNDLE_DIR',
                    'PETZ_ASSETS_DIR', 'PETZ_APPROVED_ASSETS_DIR', 'PETZ_INSTALLER_EXTRACT_DIR',
                    'PETZ_BUNDLE_V1_DIR', 'PETZ_BUNDLE_V2_DIR', 'PETZ_TEST_PETS_DIR'):
            try:
                (Path(os.environ[key]) / 'example.bin').read_bytes()
            except OSError:
                pass

    def test_babyz_input(self):
        try:
            (Path(os.environ['BABYZ_GAME_DIR']) / 'example.bin').read_bytes()
        except OSError:
            pass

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
            configured = {key: str(Path(folder) / key) for key in
                          ('ODDBALLZ_DISK_DIR', 'ODDBALLZ_ESP_DIR', 'ODDBALLZ_BUNDLE_DIR',
                           'PETZ_ASSETS_DIR', 'PETZ_APPROVED_ASSETS_DIR', 'PETZ_INSTALLER_EXTRACT_DIR',
                           'PETZ_BUNDLE_V1_DIR', 'PETZ_BUNDLE_V2_DIR', 'PETZ_TEST_PETS_DIR')}
            for subdir in ('p3', 'p4', 'p5', 'babyz', *configured):
                Path(folder, subdir).mkdir()
                Path(folder, subdir, 'example.bin').write_bytes(b'fixture')
            for name, diagnostic in [('test_configured_inputs', 'Unexpected asset access'), ('test_babyz_input', 'Unexpected asset access'), ('test_input', 'Unexpected asset access'), ('test_directory', 'Unexpected asset access'),
                                     ('test_local_comparison_files', 'Unexpected asset access'),
                                     ('test_directory_scan', 'Unexpected asset access'), ('test_skipped', 'Required fixture skipped'),
                                     ('test_expected_failure', 'Required fixture recorded an expected failure')]:
                with self.subTest(name=name):
                    result = subprocess.run([sys.executable, '-c', script, folder, name], cwd=ROOT,
                                            env={**os.environ, **configured, 'PETZ_GAME_DIR': str(Path(folder)/'p5'), 'BABYZ_GAME_DIR': str(Path(folder)/'babyz'),
                                                 'PETZ4_GAME_DIR': str(Path(folder)/'p4'), 'PETZ3_GAME_DIR': str(Path(folder)/'p3')},
                                            capture_output=True, text=True, timeout=20)
                    self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
                    self.assertIn(diagnostic, result.stdout + result.stderr)
                    if name == 'test_configured_inputs':
                        for directory in configured.values():
                            self.assertIn(str((Path(directory) / 'example.bin').resolve()), result.stderr)
                    if name == 'test_local_comparison_files':
                        for path in ('local/test-pets/sample.pet', 'local/bundle-v2/v1/manifest.json'):
                            self.assertIn(str(ROOT / path), result.stderr)

    def test_workflow_modules_import_with_original_asset_access_blocked(self):
        selections = []
        for path, cases in source_selections(ROOT).items():
            if path.endswith('.py'):
                module = path[:-3].replace('/', '.')
                selections.extend(f'{module}.{case}' if case else module for case in sorted(cases))
        self.assertTrue(selections)
        self.assertIn('tests.babyz.test_nursery_inventory', selections)
        script = r"""
import os, pathlib, sys, unittest
from tests.petz.authored_fixtures import original_asset_roots
root = pathlib.Path.cwd().resolve()
roots = original_asset_roots(root)
denied = []
def audit(event, args):
    if event not in {'open', 'os.listdir', 'os.scandir'} or not isinstance(args[0], (str, bytes, os.PathLike)):
        return
    path = pathlib.Path(os.fsdecode(args[0])).resolve()
    lower = str(path).replace('\\', '/').lower()
    if (path.suffix.lower() in {'.exe', '.dll', '.pet', '.dog', '.cat', '.env', '.toy'}
        or path.name.lower() == '.env'
        or any(path.is_relative_to(directory) for directory in roots)
        or '/others/petz ' in lower):
        denied.append(str(path))
        raise AssertionError('Original/private asset access during CI import: ' + str(path))
sys.addaudithook(audit)
# Prove the guard is active even if an original installation happens to exist.
for forbidden in [root / 'resources/petz/index.json', pathlib.Path(os.environ['PETZ_GAME_DIR']) / 'Petz 5.exe',
                  pathlib.Path(os.environ['PETZ_ASSETS_DIR']) / 'manifest.json', root / '.env']:
    try:
        forbidden.read_bytes()
    except AssertionError:
        pass
    else:
        raise AssertionError('Asset-read guard was bypassed')
assert len(denied) == 4, denied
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
                   'PETZ_ASSETS_DIR':str(Path(directory) / 'missing-prepared'),
                   'PETZ4_GAME_DIR':str(Path(directory) / 'missing-petz4'),
                   'PETZ_CRASH_REPORTS_ENABLED':'false'}
            result = subprocess.run([sys.executable, '-X', 'utf8', '-c', script, *selections],
                                    cwd=ROOT, env=env, capture_output=True, text=True, timeout=60)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
