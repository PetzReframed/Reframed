"""Package the difference between two prepared playpens made from the same asset tree."""

from __future__ import annotations

from hashlib import sha256
import json
from pathlib import Path
import tempfile

from server.petz.runtime_assets import (ODDBALLZ_MANIFEST_LIMIT, checked_path, oddballz_manifest_records,
                                parse_json_bytes, read_json, read_json_bytes)

from .bundle import FORMAT, INSTALLABLE_EGGS
from .tree import TreeError


def reconstruct_egg_manifest(base_bytes: bytes, pack: dict, *additional: dict) -> dict:
    """Apply independent packs in order, each checked against the exact original base."""
    if len(base_bytes) > ODDBALLZ_MANIFEST_LIMIT:
        raise TreeError('Base manifest exceeds the Oddballz limit')
    base = parse_json_bytes(base_bytes)
    oddballz_manifest_records(base)
    fingerprint = sha256(base_bytes).hexdigest()
    installed = base
    for delta in (pack, *additional):
        if delta.get('format') != 'oddballz-egg-pack-v1' or delta.get('baseManifestSha256') != fingerprint:
            raise TreeError('Incorrect egg pack format or base manifest fingerprint')
        installed = _install_egg(base, installed, delta)
    return installed


def _install_egg(base: dict, installed: dict, pack: dict) -> dict:
    egg, body = pack['egg'], pack['hatchable']
    code = egg['code']
    if code not in INSTALLABLE_EGGS or base.get('format') != FORMAT or base.get('stageContents') != 1:
        raise TreeError('An egg pack requires a supported download and a food-enabled base bundle')
    if [row for row in base['downloads'] if row['code'] == code] != [egg] or body['code'] != code or body['name'] != egg['name']:
        raise TreeError(f'{code} must match the available download and hatchable records')
    if any(row['code'] == code or (row['tray'], row['slot']) == (egg['tray'], egg['slot']) for row in installed['eggs']):
        raise TreeError(f'Invalid egg identity or occupied slot for {code}')
    before, changes, removed = base['files'], pack['files'], pack['removedFiles']
    if not isinstance(removed, list) or len(set(removed)) != len(removed):
        raise TreeError('Invalid removed egg resources')
    page = f'egg-info/entries/{code}/'
    # In particular, Jester replaces the uncollected page in the common library.
    # Its installed ODD may also omit an optional page resource from that library.
    if any(name not in before or name in changes or not name.startswith(page) for name in removed) or any(
        name in before and not name.startswith(page) for name in changes
    ):
        raise TreeError('The installed bundle changes resources already used by the base playpen')
    prefixes = (page, f'creatures/{code}/', f'cat-waves/{code}/', f'brain/eggs/{code}/',
                f'transforms/{code}/', f'transforms/textures/{code}/',
                'transforms/base/', 'transforms/retail/', 'transforms/textures/base/', 'transforms/textures/retail/')
    textures = body['textures']
    shared_textures = {f'textures/{stem}.bmp' for stem in textures}
    if any(not name.startswith(prefixes) and name not in shared_textures for name in changes):
        raise TreeError(f'The installed bundle adds resources unrelated to {code}')
    required = {f'creatures/{code}/lnz', f'creatures/{code}/scripts', f'eggs/{code}.flh', f'eggs/{code}.flm',
                f'cat-sounds/{code}', f'egg-tips/{code}'}
    if body.get('littleOne'):
        required.add(body['littleOne']['file'])
    required.update(body.get('textureOverrides', {}).get(stem, f'textures/{stem}.bmp') for stem in textures)
    required.update(body.get('brainTables', {}).values())
    if animation := body.get('animationOverrides'):
        required.update([animation['header'], *animation['clips'].values()])
    # One pack cannot supply a dependency missing from another pack's own base.
    missing = required.difference(before, changes) | required.intersection(removed)
    if missing:
        raise TreeError(f'{code} is missing prepared resources: {sorted(missing)}')
    files = dict(installed['files'])
    for name in removed:
        del files[name]
    for name, row in changes.items():
        if name not in before and name in files and row != files[name]:
            raise TreeError(f'Conflicting egg pack descriptors for {name}')
        files[name] = row
    manifest = {**installed, 'eggs': [*installed['eggs'], egg], 'downloads': [row for row in installed['downloads'] if row != egg],
                'hatchable': [*installed['hatchable'], body], 'files': files}
    oddballz_manifest_records(manifest)
    return manifest


def prepared_json_bytes(value):
    raw = (json.dumps(value, indent=1, sort_keys=True) + '\n').encode('utf8')
    if len(raw) > ODDBALLZ_MANIFEST_LIMIT:
        raise TreeError('Prepared Oddballz JSON exceeds the size limit')
    return raw


def read_blob(folder, name, size, digest):
    with checked_path(folder, name).open('rb') as stream:
        data = stream.read(size + 1)
    if len(data) != size or sha256(data).hexdigest() != digest:
        raise TreeError(f'Incorrect prepared bytes for {name}')
    return data


def egg_pack(base: Path, installed: Path, out: Path, code: str) -> dict:
    """Write pack.json and its verified blobs, publishing only a finished directory."""
    base, installed, out = Path(base), Path(installed), Path(out)
    try:
        if out.exists() or out.is_symlink():
            raise TreeError(f'Egg pack destination already exists: {out}')
        raw = read_json_bytes(checked_path(base, 'manifest.json'), ODDBALLZ_MANIFEST_LIMIT)
        original = parse_json_bytes(raw)
        full = read_json(checked_path(installed, 'manifest.json'), ODDBALLZ_MANIFEST_LIMIT)
        eggs = [row for row in full['eggs'] if row['code'] == code]
        bodies = [row for row in full['hatchable'] if row['code'] == code]
        if len(eggs) != 1 or len(bodies) != 1:
            raise TreeError(f'The installed bundle requires a unique {code} egg and hatchable record')
        changes = {name: row for name, row in full['files'].items() if original['files'].get(name) != row}
        result = {'format': 'oddballz-egg-pack-v1', 'baseManifestSha256': sha256(raw).hexdigest(),
                  'egg': eggs[0], 'hatchable': bodies[0], 'files': changes,
                  'removedFiles': sorted(original['files'].keys() - full['files'].keys())}
        if reconstruct_egg_manifest(raw, result) != full:
            raise TreeError(f'The installed manifest must match the base plus exactly the requested {code} egg')
        prepared_json_bytes(full)  # The installer emits this canonical representation.
        pack_bytes = prepared_json_bytes(result)
        out.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=out.parent) as temporary:
            staged = Path(temporary) / 'pack'
            staged.mkdir()
            for row in result['files'].values():
                dest = staged / row['file']
                if not dest.exists():
                    dest.write_bytes(read_blob(installed, row['file'], row['size'], row['sha256']))
            (staged / 'pack.json').write_bytes(pack_bytes)
            staged.rename(out)
        return result
    except TreeError:
        raise
    except (OSError, ValueError, TypeError, KeyError, AttributeError) as exc:
        raise TreeError(f'Cannot prepare {code} egg pack: {exc}') from exc
