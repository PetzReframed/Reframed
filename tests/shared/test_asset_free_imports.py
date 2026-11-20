"""The hosted source gate must import without an original installation."""
import os
from pathlib import Path
import shlex
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[2]


class AssetFreeImportsTests(unittest.TestCase):
    def test_workflow_modules_import_with_original_asset_access_blocked(self):
        workflow = (ROOT / '.github/workflows/game-build.yml').read_text(encoding='utf-8')
        commands = [line.strip() for line in workflow.splitlines()
                    if line.strip().startswith('python -m unittest ')]
        self.assertTrue(commands)
        selections = [name for command in commands for name in shlex.split(command)[3:]]
        self.assertTrue(selections)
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
