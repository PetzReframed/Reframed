"""Launch the application from each native package before collecting it for release."""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

if __package__:
    from .desktop_updates import PACKAGES, TARGETS, installer_name
else:
    from desktop_updates import PACKAGES, TARGETS, installer_name


GAMES = {
    'petz': 'petz-reframed',
    'oddballz': 'oddballz-reframed',
}


def only(paths, description):
    matches = list(paths)
    if len(matches) != 1:
        raise ValueError(f'Expected one {description}, found {matches}')
    return matches[0]


def run(*args, timeout=180):
    if '--smoke-test' in args:
        # A normal zero exit (for example, a premature window close) cannot pass.
        # A release Windows GUI executable has no console. Supply explicit
        # standard handles so WebView and native startup errors reach the job.
        with tempfile.TemporaryDirectory() as temp:
            report = Path(temp) / 'smoke-error.txt'
            env = {**os.environ, 'REFRAMED_INSTALLER_SMOKE_REPORT': str(report)}
            result = subprocess.run(args, timeout=timeout, capture_output=True, env=env)
            if result.returncode != 73 and report.is_file():
                print(report.read_text(encoding='utf-8', errors='replace'), file=sys.stderr, flush=True)
        for stream in (result.stdout, result.stderr):
            if stream:
                print(stream.decode('utf-8', errors='replace'), file=sys.stderr, flush=True)
        if result.returncode != 73:
            raise RuntimeError(f'Installed game did not complete File > Exit (exit code {result.returncode})')
    else:
        subprocess.run(args, check=True, timeout=timeout)


def verify(game, platform, target, output, updater_config=None):
    binary = GAMES[game]
    kind, extension = PACKAGES[platform]
    release = target / 'universal-apple-darwin' if platform == 'macos-universal' else target
    package = only((release / 'release' / 'bundle' / kind).glob(f'*{extension}'), 'installer').resolve()
    smoke = ['--smoke-test']
    if updater_config and json.loads(updater_config.read_text(encoding='utf-8'))['bundle'].get('createUpdaterArtifacts'):
        update_folder, update_extension, _ = TARGETS[platform]
        artifact = only((release / 'release/bundle' / update_folder).glob('*' + update_extension), 'updater package')
        smoke.extend(['--verify-update-package', str(artifact.resolve())])
    with tempfile.TemporaryDirectory() as temp:
        directory = Path(temp)
        if platform == 'windows-x64':
            installed = directory / 'game'
            run(package, '/S', f'/D={installed}', timeout=420)
            exe = only(installed.rglob(binary + '.exe'), 'installed game executable')
            if game == 'petz':
                import filecmp
                saver = only(installed.rglob('Petz 5 Reframed.scr'), 'installed Petz screen saver')
                if saver.parent != exe.parent or not filecmp.cmp(exe, saver, shallow=False):
                    raise ValueError('The Petz screen saver must use the installed desktop executable beside its payload')
            elif list(installed.rglob('*.scr')):
                raise ValueError('Unexpected screen saver in the Oddballz installer')
            run(exe, *smoke)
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
            run(exe, *smoke)
        else:
            run('sudo', 'apt-get', 'install', '-y', package, timeout=420)
            exe = Path('/usr/bin') / binary
            run('xvfb-run', '-a', exe, *smoke)
    output.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(package, output / installer_name(game, platform))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--game', choices=GAMES, required=True)
    parser.add_argument('--platform', choices=PACKAGES, required=True)
    parser.add_argument('--target', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--updater-config', type=Path)
    args = parser.parse_args()
    verify(args.game, args.platform, args.target, args.out, args.updater_config)
