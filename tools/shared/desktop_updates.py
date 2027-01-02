"""Collect Tauri updater signatures and build a separate GitHub release feed for each game."""

import argparse
import base64
import json
from pathlib import Path
import re
import shutil
import subprocess


ROOT = Path(__file__).resolve().parents[2]
LABELS = {
    'petz': 'Petz-Reframed',
    'oddballz': 'Oddballz-Reframed',
    'babyz': 'Babyz-Reframed',
    'image-maker': 'Image-Maker-Reframed',
}
PACKAGES = {
    'windows-x64': ('nsis', '.exe'),
    'macos-universal': ('dmg', '.dmg'),
    'linux-x64': ('deb', '.deb'),
}
TARGETS = {
    'windows-x64': ('nsis', '.exe', ('windows-x86_64',)),
    'linux-x64': ('deb', '.deb', ('linux-x86_64',)),
    'macos-universal': ('macos', '.app.tar.gz', ('darwin-aarch64', 'darwin-x86_64')),
}
RELEASES = 'https://github.com/PetzReframed/Reframed/releases'


def validate_publish_keys(public_key, private_key_present):
    if bool(public_key.strip()) != private_key_present:
        raise ValueError('Configure both DESKTOP_UPDATER_PUBLIC_KEY and DESKTOP_UPDATER_PRIVATE_KEY '
                         'to sign with a persistent key, or leave both unset for per-package keys.')


def valid_version(version):
    if not isinstance(version, str):
        return False
    core, separator, prerelease = version.partition('-')
    if not re.fullmatch(r'(?:0|[1-9][0-9]*)(?:\.(?:0|[1-9][0-9]*)){2}', core):
        return False
    return not separator or all(
        re.fullmatch(r'[A-Za-z0-9-]+', part) and not (part.isdigit() and len(part) > 1 and part[0] == '0')
        for part in prerelease.split('.')
    )


def commit_count(root=ROOT):
    shallow = subprocess.check_output(
        ['git', 'rev-parse', '--is-shallow-repository'],
        cwd=root, text=True,
    ).strip()
    if shallow != 'false':
        raise ValueError('Desktop package versioning requires a full Git history')
    return subprocess.check_output(
        ['git', 'rev-list', '--count', 'HEAD'],
        cwd=root, text=True,
    ).strip()


def package_version(ref_type, ref_name, revisions=None, *, root=ROOT):
    if ref_type == 'tag':
        if not ref_name.startswith('v') or len(ref_name) > 128 or not valid_version(ref_name[1:]):
            raise ValueError('Desktop version tags must start with v followed by a package version')
        return ref_name[1:]
    if revisions is None:
        revisions = commit_count(root)
    if not isinstance(revisions, str) or not re.fullmatch('[1-9][0-9]*', revisions):
        raise ValueError('Invalid commit count')
    # Start branch builds at 0.1.x so commit-counted packages sort above earlier 0.0.x workflow-run builds
    # while staying below tagged 1.x releases and within Windows 16-bit PE version fields.
    minor, patch = divmod(int(revisions), 65535)
    minor += 1
    if minor > 65535:
        raise ValueError('Commit count exceeds desktop package version range')
    return f'0.{minor}.{patch}'


def asset_name(game, platform):
    return f'{LABELS[game]}-{platform}{TARGETS[platform][1]}'


def installer_name(game, platform):
    return f'{LABELS[game]}-{platform}{PACKAGES[platform][1]}'


def check_signature(public_key, signature, version):
    # The Tauri CLI signs the archive but only warns about a configured key mismatch.
    # Both minisign packets carry the signing key ID after their two algorithm bytes.
    key_lines = base64.b64decode(public_key.strip(), validate=True).decode().splitlines()
    sig_lines = base64.b64decode(signature, validate=True).decode().splitlines()
    if len(key_lines) != 2 or len(sig_lines) != 4:
        raise ValueError('Unexpected minisign public key or signature format')
    key_packet = base64.b64decode(key_lines[1], validate=True)
    sig_packet = base64.b64decode(sig_lines[1], validate=True)
    if (len(key_packet) != 42 or len(sig_packet) != 74 or key_packet[2:10] != sig_packet[2:10]
            or 'version:' + version not in sig_lines[2].split('\t')):
        raise ValueError('Updater signature does not match the embedded key or release version')


def collect(game, platform, target, output, config):
    settings = json.loads(config.read_text(encoding='utf-8'))
    if settings.get('bundle', {}).get('createUpdaterArtifacts') is not True:
        raise ValueError(f'Expected a signed {platform} updater artifact')
    folder, extension, _ = TARGETS[platform]
    if platform == 'macos-universal':
        target = target / 'universal-apple-darwin'
    signatures = list((target / 'release/bundle' / folder).glob('*' + extension + '.sig'))
    if len(signatures) != 1:
        raise ValueError(f'Expected one signed {platform} updater artifact')
    signature = signatures[0]
    metadata = {'version': settings['version'], 'publicKey': settings['plugins']['updater']['pubkey'].strip(),
                'signature': signature.read_text(encoding='utf-8').strip()}
    check_signature(metadata['publicKey'], metadata['signature'], metadata['version'])
    if platform == 'macos-universal':
        shutil.copyfile(signature.with_suffix(''), output / 'installers' / asset_name(game, platform))
    inputs = output / 'updates'
    inputs.mkdir(parents=True, exist_ok=True)
    (inputs / f'{game}-{platform}.json').write_text(json.dumps(metadata), encoding='utf-8')


def write_feeds(inputs, assets, tag):
    expected = {f'{game}-{platform}.json' for game in LABELS for platform in TARGETS}
    if {p.name for p in inputs.iterdir()} != expected:
        raise ValueError('Expected all twelve desktop update metadata files')
    extras = set()
    for game in LABELS:
        versions, platforms = set(), {}
        for platform, (_, _, keys) in TARGETS.items():
            metadata = json.loads((inputs / f'{game}-{platform}.json').read_text(encoding='utf-8'))
            versions.add(metadata['version'])
            public_key, signature = metadata.get('publicKey'), metadata.get('signature')
            if not isinstance(public_key, str) or not isinstance(signature, str):
                raise ValueError(f'Missing updater key or signature for {game} {platform}')
            check_signature(public_key, signature, metadata['version'])
            name = asset_name(game, platform)
            for key in keys:
                platforms[key] = {'publicKey': public_key, 'signature': signature, 'url': f'{RELEASES}/download/{tag}/{name}'}
            if platform == 'macos-universal':
                extras.add(name)
        if len(versions) != 1:
            raise ValueError(f'Inconsistent {game} updater version')
        version = versions.pop()
        if not valid_version(version):
            raise ValueError('Invalid desktop update version')
        if tag.startswith('v') and tag[1:] != version:
            raise ValueError(f'{game} updater version {version} differs from release tag {tag}')
        name = f'{game}-update.json'
        feed = {'game': game, 'version': version, 'tag': tag, 'platforms': platforms}
        (assets / name).write_text(json.dumps(feed, sort_keys=True, separators=(',', ':')), encoding='utf-8')
        extras.add(name)
    return extras


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--game', required=True, choices=LABELS)
    parser.add_argument('--platform', required=True, choices=TARGETS)
    parser.add_argument('--target', required=True, type=Path)
    parser.add_argument('--out', required=True, type=Path)
    parser.add_argument('--config', required=True, type=Path)
    args = parser.parse_args()
    collect(args.game, args.platform, args.target, args.out, args.config)
