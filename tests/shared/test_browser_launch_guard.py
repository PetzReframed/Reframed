"""The browser launch guard (tests/shared/browser_launch_guard.py): Chromium launches get --disable-gpu, other engines are
refused, the two switches, and every test file that launches a browser is covered. No browser and no Playwright
driver is started."""
import asyncio, os, re, unittest
from pathlib import Path
from unittest import mock
from tests.shared import browser_launch_guard as guard

TESTS = Path(__file__).resolve().parents[1]  # tests/: every game's folder is scanned
LAUNCH = re.compile(r'\.(chromium|webkit|firefox)\.launch')
COVERED = re.compile(r'^(from tests[. ]|import tests\b|if not __package__: import os as _os, sys as _sys; .*import browser_launch_guard\b)', re.M)


class Options(unittest.TestCase):
    def test_chromium_gets_the_flag_once(self):
        self.assertEqual(guard.guarded('chromium', {'channel': 'msedge', 'headless': True}, {}), {'channel': 'msedge', 'headless': True, 'args': ['--disable-gpu']})
        self.assertEqual(guard.guarded('chromium', {'args': ['--autoplay-policy=no-user-gesture-required']}, {})['args'], ['--autoplay-policy=no-user-gesture-required', '--disable-gpu'])
        written = {'headless': False, 'args': ['--disable-gpu', '--window-size=1200,1000']}
        self.assertIs(guard.guarded('chromium', written, {}), written)

    def test_the_callers_options_are_not_changed(self):
        args = ['--x']; options = {'args': args}
        guard.guarded('chromium', options, {}); self.assertEqual((options, args), ({'args': ['--x']}, ['--x']))

    def test_other_engines_are_refused_with_the_reason(self):
        for engine in ('webkit', 'firefox'):
            with self.assertRaises(RuntimeError) as refused: guard.guarded(engine, {'headless': True}, {})
            for part in (engine, 'PETZ_CHECK_WEBKIT=1', 'PETZ_CHECK_GPU=1', '--disable-gpu'): self.assertIn(part, str(refused.exception))

    def test_the_webkit_switch_allows_other_engines_and_keeps_the_flag_on_chromium(self):
        environ = {'PETZ_CHECK_WEBKIT': '1'}; options = {'headless': True}
        self.assertIs(guard.guarded('webkit', options, environ), options)
        self.assertEqual(guard.guarded('chromium', {}, environ), {'args': ['--disable-gpu']})

    def test_the_gpu_switch_leaves_every_launch_as_written(self):
        environ = {'PETZ_CHECK_GPU': '1'}
        for engine in ('chromium', 'webkit', 'firefox'):
            options = {'headless': True}; self.assertIs(guard.guarded(engine, options, environ), options)
        with self.assertRaises(RuntimeError): guard.guarded('webkit', {}, {'PETZ_CHECK_GPU': 'yes', 'PETZ_CHECK_WEBKIT': '0'})


class Installed(unittest.TestCase):
    def test_playwrights_launch_methods_go_through_the_guard(self):
        BrowserType = guard.launch_class()
        if BrowserType is None: self.skipTest('Playwright is not installed')
        self.assertTrue(guard.install() and BrowserType._petz_launch_guard)
        saved = {name: BrowserType.__dict__[name] for name in ('launch', 'launch_persistent_context')}; seen = []
        async def recorded(self, *positional, **options): seen.append((self.name, positional, options))
        class Engine:
            def __init__(self, name): self.name = name
        try:
            BrowserType.launch = BrowserType.launch_persistent_context = recorded; BrowserType._petz_launch_guard = False
            self.assertTrue(guard.install())
            with mock.patch.dict(os.environ):
                for name in (guard.GPU_SWITCH, guard.WEBKIT_SWITCH): os.environ.pop(name, None)
                asyncio.run(BrowserType.launch(Engine('chromium'), channel='msedge', headless=True))
                asyncio.run(BrowserType.launch_persistent_context(Engine('chromium'), 'profile', headless=False, args=['--x']))
                with self.assertRaises(RuntimeError): asyncio.run(BrowserType.launch(Engine('webkit'), headless=True))
                os.environ[guard.WEBKIT_SWITCH] = '1'; asyncio.run(BrowserType.launch(Engine('webkit'), headless=True))
                os.environ[guard.GPU_SWITCH] = '1'; asyncio.run(BrowserType.launch(Engine('chromium'), channel='msedge'))
        finally:
            for name, method in saved.items(): setattr(BrowserType, name, method)
            BrowserType._petz_launch_guard = True
        self.assertEqual(seen, [('chromium', (), {'channel': 'msedge', 'headless': True, 'args': ['--disable-gpu']}),
                                ('chromium', ('profile',), {'headless': False, 'args': ['--x', '--disable-gpu']}),
                                ('webkit', (), {'headless': True}), ('chromium', (), {'channel': 'msedge'})])

    def test_a_python_without_playwright_has_nothing_to_guard(self):
        with mock.patch.object(guard.importlib.util, 'find_spec', return_value=None):
            self.assertIsNone(guard.launch_class()); self.assertFalse(guard.install())

    def test_a_playwright_whose_launch_class_is_not_found_is_an_error(self):
        # The guard once looked in one module only; when Playwright renamed it, every launch went unguarded in silence.
        with mock.patch.object(guard.importlib.util, 'find_spec', return_value=object()),              mock.patch.object(guard.importlib, 'import_module', side_effect=ImportError('renamed')):
            with self.assertRaisesRegex(RuntimeError, 'cannot guard this Playwright'): guard.launch_class()
            with self.assertRaisesRegex(RuntimeError, guard.FLAG): guard.install()


class Coverage(unittest.TestCase):
    def test_every_file_that_launches_a_browser_installs_the_guard(self):
        # `python -m tests.<name>` imports the package; `python tests/<name>.py` needs a top-level import of it, or the
        # script line for a file that imports nothing else from the package.
        missing = [path.name for path in sorted(TESTS.rglob('*.py')) if path.name != 'browser_launch_guard.py'
                   and LAUNCH.search(text := path.read_text(encoding='utf-8')) and not COVERED.search(text)]
        self.assertEqual(missing, [])


if __name__ == '__main__': unittest.main()
