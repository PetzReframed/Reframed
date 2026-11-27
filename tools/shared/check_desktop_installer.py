"""Launch the application from each native package before collecting it for release."""
import argparse
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile


GAMES = {
    'petz': ('Petz-5-Reframed', 'petz-reframed'),
    'oddballz': ('Oddballz-Reframed', 'oddballz-reframed'),
}
PACKAGES = {
    'windows-x64': ('nsis', '.exe'),
    'macos-universal': ('dmg', '.dmg'),
    'linux-x64': ('deb', '.deb'),
}


def only(paths, description):
    matches = list(paths)
    if len(matches) != 1:
        raise ValueError(f'Expected one {description}, found {matches}')
    return matches[0]


def run(*args, timeout=180):
    subprocess.run(args, check=True, timeout=timeout)


def verify(game, platform, target, output):
    label, binary = GAMES[game]
    kind, extension = PACKAGES[platform]
    release = target / 'universal-apple-darwin' if platform == 'macos-universal' else target
    package = only((release / 'release' / 'bundle' / kind).glob(f'*{extension}'), 'installer').resolve()
    with tempfile.TemporaryDirectory() as temp:
        directory = Path(temp)
        if platform == 'windows-x64':
            installed = directory / 'game'
            run(package, '/S', f'/D={installed}', timeout=420)
            exe = only(installed.rglob(binary + '.exe'), 'installed game executable')
            run(exe, '--smoke-test')
        elif platform == 'macos-universal':
            # macOS exposes its temporary folder under /var, a symlink. Tauri's
            # executable-path check requires a launch path with no symlink components.
            installed = directory.resolve()
            volume = installed / 'mount'
            volume.mkdir()
            run('hdiutil', 'attach', '-readonly', '-nobrowse', '-mountpoint', volume, package)
            try:
                bundle = only(volume.glob('*.app'), 'game application bundle')
                application = installed / bundle.name
                run('ditto', bundle, application)
            finally:
                pending = sys.exception()
                try:
                    run('hdiutil', 'detach', volume)
                except subprocess.SubprocessError as cleanup:
                    if pending is None:
                        raise
                    pending.add_note(f'Could not detach the installer: {cleanup}')
            exe = application / 'Contents' / 'MacOS' / binary
            run('lipo', exe, '-verify_arch', 'arm64', 'x86_64')
            run(exe, '--smoke-test')
        else:
            run('sudo', 'apt-get', 'install', '-y', package, timeout=420)
            exe = Path('/usr/bin') / binary
            run('xvfb-run', '-a', exe, '--smoke-test')
    output.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(package, output / f'{label}-{platform}{extension}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--game', choices=GAMES, required=True)
    parser.add_argument('--platform', choices=PACKAGES, required=True)
    parser.add_argument('--target', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    verify(args.game, args.platform, args.target, args.out)
