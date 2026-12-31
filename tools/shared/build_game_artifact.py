"""Package committed engine code, never imported assets or player data."""
from __future__ import annotations
import argparse
import hashlib
import io
import json
from pathlib import Path, PurePosixPath
import re
import subprocess
import zipfile

REPOSITORY = 'PetzReframed/Reframed'
WEB_SUFFIXES = {'.js', '.css', '.html', '.json', '.wasm', '.md', '.LICENSE'}
MOD_VALIDATOR = 'tools/petz/validate_mod_package.mjs'
ENGINE_FILES = {
    '.dockerignore', '.env.example', 'Dockerfile', 'LICENSE', 'README.md', 'compose.yaml', 'compose.online.yaml',
    'package.json', 'package-lock.json', 'wasm/native-wasm-kernels.ts', MOD_VALIDATOR,
    'tools/shared/build_release.py', 'tools/shared/build_web_release.mjs', 'tools/shared/prepare_http_compression.py',
    'tools/shared/http_brotli.mjs', 'tools/petz/verify-native-wasm.cjs', 'tools/shared/vendor-fflate.cjs',
    'deploy/server.py', 'deploy/healthcheck.py', 'deploy/compression.py', 'deploy/web_releases.py', 'deploy/smoke.py',
}
MOD_VALIDATOR_FILES = {MOD_VALIDATOR, 'web/petz/browser-mod-pack.js', 'web/petz/browser-mod-manifest-schema.js',
                       'web/petz/browser-mod-music-storage.js', 'web/petz/browser-mod-music-profile.js',
                       'web/petz/browser-mod-content-types.js', 'web/petz/browser-mod-engine.js',
                       'web/shared/browser-file-backup.js', 'web/petz/browser-playscene-file.js', 'web/vendor/fflate.js',
                       'web/petz/custom-breed-file.js', 'web/petz/species.js', 'web/petz/native-breed-code-evidence.js',
                       'web/petz/native-resource-inspection.js', 'web/petz/breed-file.js', 'web/petz/byte-patches.js',
                       'web/petz/native-base64.js', 'web/petz/reframed-breed-format.js',
                       'web/shared/browser-sound-flac.js', 'web/shared/reframed-package-zip.js'}

def allowed(name):
    p = PurePosixPath(name)
    if p.is_absolute() or '..' in p.parts or '\\' in name or ':' in name:
        return False
    if name in ENGINE_FILES:
        return True
    if not p.parts or any(part.startswith('.') for part in p.parts):
        return False
    return ((p.parts[0] == 'web' and p.suffix in WEB_SUFFIXES)
            # The Intro pages' own pictures (web/content/images): JPEG XL files only, in that folder only.
            or (len(p.parts) == 4 and p.parts[:3] == ('web', 'content', 'images') and p.suffix == '.jxl')
            or (p.parent.as_posix() in ('tools/petz/online', 'tools/petz/pet_picture') and p.suffix == '.mjs')
            or (p.parts[0] == 'server' and p.suffix == '.py'))

def package(files, commit, out, *, with_breed_validator=False):
    if not re.fullmatch(r'[0-9a-f]{40}', commit):
        raise ValueError('Expected full source commit SHA')
    selected = {name: data for name, data in files.items() if allowed(name)}
    required = {'server/shared/server.py', 'server/shared/changelog.py', 'deploy/server.py', 'deploy/healthcheck.py',
                'deploy/compression.py', 'deploy/web_releases.py',
                'tools/shared/build_web_release.mjs', 'tools/shared/prepare_http_compression.py', 'tools/shared/http_brotli.mjs',
                'tools/petz/verify-native-wasm.cjs', 'package.json', 'package-lock.json',
                'web/petz/native-application-page.js',
                'web/petz/native-wasm-kernels.wasm', 'web/petz/native-wasm-kernels-scalar.wasm',
                'web/content/ui-en.json', 'web/vendor/fflate.js', 'web/vendor/fflate.LICENSE',
                # the JPEG XL codec and the picture worker the release build copies and builds (tools/shared/build_web_release.mjs)
                'web/shared/browser-picture-keep-worker.js', 'web/vendor/jxl_dec.wasm', 'web/vendor/jxl_enc.wasm',
                'web/vendor/jxl.LICENSE', 'web/vendor/jxl-third-party.LICENSE'}
    required.update(MOD_VALIDATOR_FILES)
    if not required <= selected.keys():
        raise ValueError('Incomplete engine source tree: ' + ', '.join(sorted(required-selected.keys())))
    if not any(re.fullmatch(r'web/content/changelog/\d{4}-\d{2}-\d{2}(?:-pr-[1-9]\d*)?\.json', name) for name in selected):
        raise ValueError('Incomplete engine source tree: web/content/changelog/YYYY-MM-DD[-pr-<number>].json')
    digest = lambda data: hashlib.sha256(data).hexdigest()
    inventory = [{'path': name, 'bytes': len(data), 'sha256': digest(data)} for name, data in sorted(selected.items())]
    selected['engine-files.json'] = (json.dumps({'sourceCommit': commit, 'files': inventory}, sort_keys=True, indent=2)+'\n').encode()
    buffer = io.BytesIO()
    # ZIP_STORED avoids cross-zlib-version differences; upload transport may compress it.
    with zipfile.ZipFile(buffer, 'w', compression=zipfile.ZIP_STORED) as archive:
        for name, data in sorted(selected.items()):
            item = zipfile.ZipInfo(name, (1980, 1, 1, 0, 0, 0))
            item.create_system = 3
            item.external_attr = 0o100644 << 16
            archive.writestr(item, data)
    data = buffer.getvalue()
    contract = {'contractVersion': 1, 'repository': REPOSITORY, 'sourceCommit': commit,
                'engineVersion': 'git-'+commit, 'assetApi': 1, 'supportedAssetTypes': [],
                'capabilities': {'validationStatus': 'no-runtime-adapters', 'externalOriginalAssetsRequired': True},
                'artifacts': [{'path': 'petz5reframed-engine.zip', 'bytes': len(data), 'sha256': digest(data)}]}
    out.mkdir(parents=True, exist_ok=False)
    (out/'petz5reframed-engine.zip').write_bytes(data)
    (out/'game-build-contract.json').write_text(json.dumps(contract, sort_keys=True, indent=2)+'\n', encoding='utf8', newline='\n')
    # Opt-in interface: the existing catalog consumer pins the exact older contract and its single archive.
    validator = {'validatorContractVersion': 1, 'repository': REPOSITORY, 'sourceCommit': commit,
                 'engineVersion': 'git-'+commit, 'assetApi': 1, 'validatedAssetTypes': ['music', 'playscenes', 'skins'],
                 'artifact': contract['artifacts'][0], 'entrypoint': MOD_VALIDATOR, 'minimumNodeVersion': '22.13.0',
                 'input': 'one-package-path', 'output': 'json-result-v1', 'originalAssetsRequired': False}
    (out/'game-validator-contract.json').write_text(json.dumps(validator, sort_keys=True, indent=2)+'\n', encoding='utf8', newline='\n')
    if with_breed_validator:
        breed_validator = {**validator, 'validatorContractVersion': 2,
                           'validatedAssetTypes': ['breeds', *validator['validatedAssetTypes']],
                           'arguments': ['--allow-breeds'], 'output': 'json-result-v2',
                           'breedIdentityFields': ['path', 'sha256', 'id', 'listedName', 'fileName', 'species']}
        (out/'game-breed-validator-contract.json').write_text(
            json.dumps(breed_validator, sort_keys=True, indent=2)+'\n', encoding='utf8', newline='\n')
    return contract

def committed_files(root, commit):
    # Read Git blobs, not a possibly dirty worktree; reject symlinks/submodules.
    records = subprocess.check_output(['git', 'ls-tree', '-rz', '--full-tree', commit, '--',
                                       'web', 'server', *sorted(ENGINE_FILES)], cwd=root).split(b'\0')
    blobs = []
    for record in filter(None, records):
        header, raw_name = record.split(b'\t', 1)
        mode, kind, oid = header.decode().split()
        name = raw_name.decode('utf8')
        if allowed(name):
            if kind != 'blob' or mode not in {'100644', '100755'}:
                raise ValueError('Unsupported source entry: '+name)
            blobs.append((name, oid))
    object_ids = dict.fromkeys(oid for _, oid in blobs)
    payload = subprocess.check_output(['git', 'cat-file', '--batch'], cwd=root,
                                     input=''.join(oid+'\n' for oid in object_ids).encode())
    contents = {}
    offset = 0
    for oid in object_ids:
        end = payload.index(b'\n', offset)
        actual, kind, size = payload[offset:end].decode().split()
        if actual != oid or kind != 'blob':
            raise ValueError('Unexpected Git object response')
        size = int(size)
        start = end+1
        contents[oid] = payload[start:start+size]
        if len(contents[oid]) != size or payload[start+size:start+size+1] != b'\n':
            raise ValueError('Truncated Git object response')
        offset = start+size+1
    if offset != len(payload):
        raise ValueError('Unexpected trailing Git object response')
    return {name: contents[oid] for name, oid in blobs}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, default=Path(__file__).resolve().parents[2])
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--with-breed-validator', action='store_true',
                        help='Also emit the opt-in offline validator contract with verified native breed identities')
    args = parser.parse_args()
    commit = subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=args.root, text=True).strip()
    print(json.dumps(package(committed_files(args.root, commit), commit, args.out,
                             with_breed_validator=args.with_breed_validator), indent=2))

if __name__ == '__main__':
    main()
