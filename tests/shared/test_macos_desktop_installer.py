from contextlib import nullcontext
from pathlib import Path
from subprocess import CalledProcessError, CompletedProcess
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch

from tools.shared.check_desktop_installer import SMOKE_TIMEOUT_SECONDS, run as run_installer_command, verify


class MacOSDesktopInstallerTests(TestCase):
    def test_smoke_requires_verified_file_exit_code(self):
        for code in (0, 1, 73):
            with self.subTest(code=code), patch('tools.shared.check_desktop_installer.subprocess.run',
                                               return_value=CompletedProcess([], code)):
                if code == 73:
                    run_installer_command('game', '--smoke-test')
                else:
                    with self.assertRaisesRegex(RuntimeError, 'did not complete File > Exit'):
                        run_installer_command('game', '--smoke-test')

    def test_installer_failure_surfaces_gui_subsystem_output(self):
        from contextlib import redirect_stderr
        from io import StringIO

        messages = StringIO()
        def gui_process(args, *, timeout, capture_output, env):
            Path(env['REFRAMED_INSTALLER_SMOKE_REPORT']).write_text('storage error', encoding='utf-8')
            return CompletedProcess(args, 1, stdout=b'', stderr=b'WebView startup')

        with patch('tools.shared.check_desktop_installer.subprocess.run', side_effect=gui_process) as launch:
            with redirect_stderr(messages), self.assertRaisesRegex(RuntimeError, 'exit code 1'):
                run_installer_command('game.exe', '--smoke-test')
        self.assertTrue(launch.call_args.kwargs['capture_output'])
        self.assertEqual(launch.call_args.kwargs['timeout'], SMOKE_TIMEOUT_SECONDS)
        self.assertIn('storage error', messages.getvalue())
        self.assertIn('WebView startup', messages.getvalue())

    def test_launch_installed_universal_game_after_detaching_its_image(self):
        with TemporaryDirectory() as temp:
            root = Path(temp)
            package = root / 'universal-apple-darwin/release/bundle/dmg/Petz Reframed.dmg'
            package.parent.mkdir(parents=True)
            package.touch()
            commands = []
            options = []

            def run(*args, **kwargs):
                commands.append(args)
                options.append(kwargs)
                if args[:2] == ('hdiutil', 'attach'):
                    volume = args[args.index('-mountpoint') + 1]
                    binary = volume / 'Petz Reframed.app/Contents/MacOS/petz-reframed'
                    binary.parent.mkdir(parents=True)
                    binary.touch()

            # Include a non-canonical spelling even on hosts where /var is a directory.
            nested = root / 'nested'
            nested.mkdir()
            with patch('tools.shared.check_desktop_installer.run', run), patch(
                'tools.shared.check_desktop_installer.tempfile.TemporaryDirectory',
                return_value=nullcontext(str(nested / '..')),
            ):
                verify('petz', 'macos-universal', root, root / 'out')

            mount = commands[0][commands[0].index('-mountpoint') + 1]
            application = mount.parent.resolve() / 'Petz Reframed.app'
            binary = application / 'Contents/MacOS/petz-reframed'
            self.assertEqual(commands[1:], [
                ('ditto', mount / application.name, application),
                ('hdiutil', 'detach', mount),
                ('lipo', binary, '-verify_arch', 'arm64', 'x86_64'),
                (binary, '--smoke-test'),
                (binary, '--desktop-overlay-smoke'),
            ])
            self.assertEqual(options[1], {'timeout': 420})

    def test_detach_failure_preserves_missing_bundle_error(self):
        with TemporaryDirectory() as temp:
            root = Path(temp)
            package = root / 'universal-apple-darwin/release/bundle/dmg/empty.dmg'
            package.parent.mkdir(parents=True)
            package.touch()

            def run(*args):
                if args[:2] == ('hdiutil', 'detach'):
                    raise CalledProcessError(16, args)

            with patch('tools.shared.check_desktop_installer.run', run):
                with self.assertRaisesRegex(ValueError, 'Expected one game application bundle') as failed:
                    verify('petz', 'macos-universal', root, root / 'out')
            self.assertIn('Could not detach the installer', failed.exception.__notes__[0])
