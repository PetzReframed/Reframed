"""Launch the application from each native package before collecting it for release."""
import argparse
import json
import os
from pathlib import Path
import re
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
    'babyz': 'babyz-reframed',
    'image-maker': 'image-maker-reframed',
}


def only(paths, description):
    matches = list(paths)
    if len(matches) != 1:
        raise ValueError(f'Expected one {description}, found {matches}')
    return matches[0]


SMOKE_TIMEOUT_SECONDS = 360


def run(*args, timeout=None):
    if '--smoke-test' in args:
        if timeout is None:
            timeout = SMOKE_TIMEOUT_SECONDS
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
        subprocess.run(args, check=True, timeout=180 if timeout is None else timeout)


def check_uninstall_controls(script):
    # Macro expansion can quote NSIS operands with any of its three delimiters.
    script = script.translate(str.maketrans('', '', '"\'`')).replace('\r\n', '\n')
    control_patterns = {
        'delete player data': r'CreateWindowEx\([^\n]*?w \$\(deleteAppData\), i ([\w|]+),',
        'launch game': r'nsDialogs::CreateControl BUTTON ([\w|]+)[^\n]*\n\s*Pop \$mui\.FinishPage\.Run\b',
        'desktop shortcut': r'nsDialogs::CreateControl BUTTON ([\w|]+)[^\n]*\n\s*Pop \$mui\.FinishPage\.ShowReadme\b',
    }
    visible, disabled = 0x10000000, 0x08000000
    for name, pattern in control_patterns.items():
        match = re.search(pattern, script, re.IGNORECASE)
        if not match:
            raise ValueError(f'Expected generated NSIS control for {name}')
        style = 0
        for flag in match[1].split('|'):
            style |= int(flag, 0)
        expected = disabled if name == 'delete player data' else visible
        if style & (visible | disabled) != expected:
            raise ValueError(f'Unexpected NSIS window style for {name}')
    section = re.search(r'^\s*Section Uninstall\s*$(.*?)^\s*SectionEnd\b', script, re.MULTILINE | re.DOTALL | re.I)
    if not section or not re.search(
        r'^\s*StrCpy \$DeleteAppDataCheckboxState 0\s*$.*?^\s*IntCmp \$DeleteAppDataCheckboxState 1\s',
        section[1], re.MULTILINE | re.DOTALL | re.I,
    ):
        raise ValueError('NSIS must clear the delete-data state before checking it during uninstall')


def verify_nsis_controls(script):
    # Full-script -PPO cannot resolve Tauri's custom plugin calls. Expand the
    # controls with the installed MUI headers and the generated hook include.
    template = script.read_text(encoding='utf-8-sig')
    section = only(re.findall(r'^Section Uninstall\s*$(.*?)^SectionEnd\b', template, re.M | re.S), 'uninstall section')
    pieces = [
        '!include MUI2.nsh',
        '!include FileFunc.nsh',
        only(re.findall(r'^!include "[^"\n]*installer-hooks\.nsh"$', template, re.M), 'installer hooks include'),
        only(re.findall(r'^!define BUNDLEID .+$', template, re.M), 'bundle identifier'),
        only(re.findall(r'^!define MUI_FINISHPAGE_NOAUTOCLOSE\b.*?^!insertmacro MUI_PAGE_FINISH\b',
                        template, re.M | re.S), 'installer finish page'),
        only(re.findall(r'^\s*System::Call [^\n]*CreateWindowEx[^\n]*\$\(deleteAppData\)[^\n]*',
                        template, re.M), 'delete-data checkbox'),
        'Section Uninstall',
    ]
    # Keep the two blocks in template order so a late reset fails the check.
    pieces.extend(re.findall(
        r'^[ \t]*!ifmacrodef NSIS_HOOK_PREUNINSTALL\b.*?^[ \t]*!endif\b|'
        r'^[ \t]*\$\{If\} \$DeleteAppDataCheckboxState\b.*?^[ \t]*\$\{EndIf\}',
        section, re.M | re.S,
    ))
    pieces.append('SectionEnd')
    compiler = Path(os.environ['LOCALAPPDATA']) / 'tauri/NSIS/makensis.exe'
    expanded = subprocess.run(
        [compiler, '-INPUTCHARSET', 'UTF8', '-OUTPUTCHARSET', 'UTF8', '-PPO', '-'],
        input='\n'.join(pieces) + '\n', cwd=script.parent, check=True, stdout=subprocess.PIPE,
        encoding='utf-8', timeout=180,
    )
    check_uninstall_controls(expanded.stdout)


def verify_windows_uninstall(game, exe, directory, release):
    local = Path(os.environ['LOCALAPPDATA'])
    script = only((release / 'release/nsis').glob('*/installer.nsi'), 'generated NSIS script').resolve()
    verify_nsis_controls(script)
    identifier = f'org.reframed.{game}'
    profile = local / identifier
    retained = {
        profile / 'EBWebView' / 'retention-check': b'webview profile',
        Path(os.environ['APPDATA']) / identifier / 'retention-check': b'roaming profile',
    }
    resource_folder = {
        'petz': Path('Adopted Petz/retention.pet'),
        'oddballz': Path('Eggz/retention.egg'),
        'image-maker': Path('Animations/retention.json'),
    }.get(game)
    if resource_folder is not None:
        resource = Path('resources') / game / resource_folder
        retained[exe.parent / resource] = b'installation resource'
        retained[profile / resource] = b'per-user resource'
    for path, content in retained.items():
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open('xb') as stream:
            stream.write(content)
    # Launch the copy synchronously. Without _?= NSIS forks a temporary
    # uninstaller and exits before the filesystem checks can run.
    uninstaller = directory / 'remove.exe'
    shutil.copyfile(exe.parent / 'uninstall.exe', uninstaller)
    run(uninstaller, '/S', f'_?={exe.parent}', timeout=420)
    if exe.exists() or (game == 'petz' and (exe.parent / 'Petz Reframed.scr').exists()):
        raise ValueError('Uninstall left a game executable installed')
    for path, content in retained.items():
        if not path.is_file() or path.read_bytes() != content:
            raise ValueError(f'Uninstall removed or changed player data at {path}')


def verify(game, platform, target, output, updater_config=None, *, check_windows_uninstall=False):
    binary = GAMES[game]
    kind, extension = PACKAGES[platform]
    release = target / 'universal-apple-darwin' if platform == 'macos-universal' else target
    package = only((release / 'release' / 'bundle' / kind).glob(f'*{extension}'), 'installer').resolve()
    smoke = ['--smoke-test']
    config = json.loads(updater_config.read_text(encoding='utf-8')) if updater_config else {}
    if config.get('bundle', {}).get('createUpdaterArtifacts'):
        update_folder, update_extension, _ = TARGETS[platform]
        artifact = only((release / 'release/bundle' / update_folder).glob('*' + update_extension), 'updater package')
        smoke.extend(['--verify-update-package', str(artifact.resolve()),
                      '--verify-update-public-key', config['plugins']['updater']['pubkey']])
    with tempfile.TemporaryDirectory() as temp:
        directory = Path(temp)
        if platform == 'windows-x64':
            installed = directory / 'game'
            run(package, '/S', f'/D={installed}', timeout=420)
            exe = only(installed.rglob(binary + '.exe'), 'installed game executable')
            if game == 'petz':
                import filecmp
                saver = only(installed.rglob('Petz Reframed.scr'), 'installed Petz screen saver')
                if saver.parent != exe.parent or not filecmp.cmp(exe, saver, shallow=False):
                    raise ValueError('The Petz screen saver must use the installed desktop executable beside its payload')
            elif list(installed.rglob('*.scr')):
                raise ValueError(f'Unexpected screen saver in the {game} installer')
            run(exe, *smoke)
            if game == 'petz':
                run(Path(sys.executable), Path(__file__).with_name('check_windows_overlay.py'), exe, timeout=120)
                run(Path(sys.executable), Path(__file__).with_name('check_windows_saver_activation.py'), exe, timeout=260)
            # NSIS uses the account's real shell folders even with /D.
            if check_windows_uninstall:
                verify_windows_uninstall(game, exe, directory, release)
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
                run('ditto', bundle, application, timeout=420)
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
            if game == 'petz':
                run(exe, '--desktop-overlay-smoke', timeout=60)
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
    parser.add_argument('--check-windows-uninstall', action='store_true',
                        help='Exercise Windows uninstall and profile retention in a disposable test account')
    args = parser.parse_args()
    verify(args.game, args.platform, args.target, args.out, args.updater_config,
           check_windows_uninstall=args.check_windows_uninstall)
