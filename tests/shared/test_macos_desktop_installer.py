from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch

from tools.shared.check_desktop_installer import verify


class MacOSDesktopInstallerTests(TestCase):
    def test_verify_both_slices_of_the_mounted_game_before_launch(self):
        with TemporaryDirectory() as temp:
            root = Path(temp)
            package = root / 'universal-apple-darwin/release/bundle/dmg/Petz 5 Reframed.dmg'
            package.parent.mkdir(parents=True)
            package.touch()
            commands = []

            def run(*args):
                commands.append(args)
                if args[:2] == ('hdiutil', 'attach'):
                    volume = args[args.index('-mountpoint') + 1]
                    binary = volume / 'Petz 5 Reframed.app/Contents/MacOS/petz-reframed'
                    binary.parent.mkdir(parents=True)
                    binary.touch()

            with patch('tools.shared.check_desktop_installer.run', run):
                verify('petz', 'macos-universal', root, root / 'out')

            mount = commands[0][commands[0].index('-mountpoint') + 1]
            binary = mount / 'Petz 5 Reframed.app/Contents/MacOS/petz-reframed'
            self.assertEqual(commands[1:], [
                ('lipo', binary, '-verify_arch', 'arm64', 'x86_64'),
                (binary, '--smoke-test'),
                ('hdiutil', 'detach', mount),
            ])
