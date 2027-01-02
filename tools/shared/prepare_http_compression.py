"""Prepare verified gzip and brotli sidecars offline; never change the raw input tree.

The output manifest is published last. HTTP serving must negotiate encoding and
validate these descriptors, using the representation's hash as its strong ETag. The mutable
application manifest and dynamically materialized browser-i18n.js stay raw.

Brotli (quality 11) comes from tools/shared/http_brotli.mjs, because Python has no brotli in its standard
library: `--brotli node` runs it with Node.js now, `--brotli DIR` takes what it prepared earlier in DIR
(a build stage that has Node but no Python), `--brotli none` makes gzip only, and the default uses Node
when it is installed. That tool decodes every representation it makes and compares it with the raw file.
A file whose raw SHA-256 an earlier output (this --out, or --cache DIR) already lists is not compressed again.
"""
from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor
import gzip
import hashlib
import io
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import zlib


MANIFEST = 'http-compression.json'
FORMAT = 'petz-http-compression-v1'
BROTLI_SCRIPT = Path(__file__).resolve().parent / 'http_brotli.mjs'
BROTLI_MANIFEST = 'brotli.json'
HELP_PACKET = 'petz5-help.json'


def digest(data):
    return hashlib.sha256(data).hexdigest()


def file_digest(path):
    checksum = hashlib.sha256()
    with path.open('rb') as source:
        while block := source.read(1024 * 1024):
            checksum.update(block)
    return checksum.hexdigest()


def checked_path(root, relative):
    path = root / relative
    if path.is_symlink() or not path.resolve().is_relative_to(root):
        raise ValueError(f'Input escapes its root or is a symlink: {relative}')
    if not path.is_file():
        raise ValueError(f'Missing input: {relative}')
    return path


def bundle_inventory(root):
    path = checked_path(root, 'manifest.json')
    raw = path.read_bytes()
    if len(raw) > 1024 * 1024:
        raise ValueError('Application manifest is too large')
    def unique_object(pairs):
        result = {}
        for key, value in pairs:
            if key in result:
                raise ValueError('Duplicate application manifest field')
            result[key] = value
        return result
    value = json.loads(raw, object_pairs_hook=unique_object)
    if not isinstance(value, dict) or value.get('format') not in ('petz-native-application-v1', 'petz-native-application-v2'):
        raise ValueError('Unsupported application manifest')
    entries = value.get('entries')
    if not isinstance(entries, list) or not 1 <= len(entries) <= 256:
        raise ValueError('Invalid application entries')
    descriptors = [(value.get('strings'), '.json')]
    keys = set()
    for entry in entries:
        if not isinstance(entry, dict) or not isinstance(entry.get('key'), str) or not entry['key'] or entry['key'] in keys:
            raise ValueError('Invalid or duplicate application entry key')
        keys.add(entry['key'])
        descriptors.append((entry, '.json'))
    if 'bytes' in value:
        table = value['bytes']
        if not isinstance(table, dict):
            raise ValueError('Invalid byte table')
        # v2 lists one byte file per module (`files`); v1 the parts of one table.
        listed = 'files' if value['format'].endswith('-v2') else 'parts'
        if listed in table:
            parts = table[listed]
            if not isinstance(parts, list) or not 1 <= len(parts) <= 4096:
                raise ValueError('Invalid byte table parts')
            if any(not isinstance(part, dict) or type(part.get('size')) is not int or part['size'] <= 0 for part in parts):
                raise ValueError('Invalid byte table part size')
            if type(table.get('size')) is not int or sum(part['size'] for part in parts) != table['size']:
                raise ValueError('Byte table size mismatch')
            # A byte file that holds pictures travels only as its JPEG XL form (tools/petz/bundle_jxl.py), named in its row.
            descriptors.extend((part.get('jxl', part), '.bin') for part in parts)
        else:
            descriptors.append((table, '.bin'))
    scenes = value.get('scenes', [])
    if not isinstance(scenes, list) or len(scenes) > 256:
        raise ValueError('Invalid deferred scenes')
    seen_scenes = set()
    for scene in scenes:
        if (not isinstance(scene, dict) or not isinstance(scene.get('key'), str) or scene.get('key') not in keys
                or scene['key'] in seen_scenes):
            raise ValueError('Invalid deferred scene entry')
        seen_scenes.add(scene['key'])
        descriptors.extend(((scene.get('packet'), '.json'), (scene.get('bytes'), '.bin')))
    inventory = {}
    for entry, extension in descriptors:
        if (not isinstance(entry, dict) or type(entry.get('size')) is not int
                or not 0 < entry['size'] <= 256 * 1024 * 1024
                or not isinstance(entry.get('sha256'), str)
                or not re.fullmatch('[a-f0-9]{64}', entry['sha256'])
                or entry.get('file') != entry['sha256'] + extension):
            raise ValueError('Invalid content-addressed resource descriptor')
        expected = (entry['size'], entry['sha256'])
        previous = inventory.setdefault(entry['file'], expected)
        if previous != expected:
            raise ValueError('Conflicting resource descriptors')
    return inventory, digest(raw)


def atomic_write(out, relative, data):
    target = out / relative
    if not target.resolve().is_relative_to(out):
        raise ValueError('Compression output escapes its root')
    target.parent.mkdir(parents=True, exist_ok=True)
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(dir=target.parent, prefix='.compression-', delete=False) as stream:
            temporary = Path(stream.name)
            stream.write(data)
        # Temporary files start at 0600; the image serves these as a different UID.
        os.chmod(temporary, 0o644)
        os.replace(temporary, target)
    finally:
        if temporary is not None and temporary.exists():
            temporary.unlink()


def gzip_bytes(raw):
    output = io.BytesIO()
    # GzipFile fixes the header OS byte as well as excluding source names/times.
    with gzip.GzipFile(filename='', mode='wb', fileobj=output, compresslevel=9, mtime=0) as stream:
        stream.write(raw)
    return output.getvalue()


def engine_inventory(root):
    return {path.relative_to(root).as_posix(): None for path in sorted(root.rglob('*'))
            if path.is_file() and path.suffix in ('.js', '.css', '.wasm', '.html')
            and path.name != 'browser-i18n.js'}


def voice_inventory(root):
    """The Vosk engine module and model files of a voice folder (served under /voice/vosk/), when that engine is
    installed: the files of server/petz/voice_engine_files.py, each of its size and SHA-256. The dictionary is gzip
    already and the optional Moonshine files stay plain."""
    from server.petz import voice_engine
    if not voice_engine.vosk_engine_available(root):
        return {}
    return {name: row for name, row in voice_engine.kept_files().items() if name.startswith('vosk/')}


def babyz_inventory(root):
    """A prepared Babyz page (tools/babyz/hosted_nursery.py): index.html and its text files, each named by its SHA-256
    (assets/<sha256>.js, .mjs, .css or .json). Its PNG pictures and WAV or FLAC recordings stay plain, as the game's own
    pictures and sounds do; a recording is also answered by byte range, which needs the plain file."""
    inventory = {'index.html': None}
    assets = root / 'assets'
    for path in sorted(assets.iterdir()) if assets.is_dir() else ():
        match = re.fullmatch(r'([a-f0-9]{64})\.(?:js|mjs|css|json)', path.name)
        if match:
            inventory['assets/' + path.name] = (path.stat().st_size, match[1])
    return inventory


def earlier(directory):
    """Representations an earlier run left in directory, by raw SHA-256; an unreadable manifest lists none."""
    try:
        value = json.loads((directory / MANIFEST).read_bytes())
        return {entry['rawSha256']: entry for entry in value['entries']} if value['format'] == FORMAT else {}
    except (OSError, ValueError, KeyError, TypeError):
        return {}


def earlier_gzip(caches, identity, raw):
    for directory, known in caches:
        try:
            entry = known[identity[1]]
            checksum = entry['gzipSha256']
            if (entry['rawSize'] != len(raw) or not re.fullmatch('[a-f0-9]{64}', checksum)
                    or entry['gzip'] != checksum + '.gz'):
                continue
            path = checked_path(directory, entry['gzip'])
            if not 0 < path.stat().st_size < len(raw):
                continue
            body = path.read_bytes()
            if digest(body) != checksum:
                continue
            # A stale cache can point at another intact member. Compare its decoded bytes to this input.
            with gzip.GzipFile(fileobj=io.BytesIO(body)) as stream:
                view = memoryview(raw)
                for start in range(0, len(view), 1024 * 1024):
                    chunk = view[start:start + 1024 * 1024]
                    if stream.read(len(chunk)) != chunk:
                        break
                else:
                    if not stream.read(1):
                        return body
        except (OSError, EOFError, ValueError, KeyError, TypeError, zlib.error):
            pass
    return None


def brotli_representations(root, out, names, source, cache):
    """{path: its row of tools/shared/http_brotli.mjs} and the directory holding the .br files."""
    if source == 'node':
        node = shutil.which('node')
        if node is None:
            raise ValueError('Brotli representations need Node.js (tools/shared/http_brotli.mjs); or use --brotli DIR or --brotli none')
        with tempfile.NamedTemporaryFile('w', suffix='.json', delete=False, encoding='utf-8') as listing:
            json.dump(sorted(names), listing)
        try:
            command = [node, str(BROTLI_SCRIPT), '--root', str(root), '--out', str(out), '--list', listing.name]
            if cache is not None:
                command += ['--cache', str(cache)]
            env = dict(os.environ)
            env.setdefault('UV_THREADPOOL_SIZE', str(max(4, min(8, os.cpu_count() or 4))))
            if subprocess.run(command, check=False, env=env).returncode:
                raise ValueError('Brotli compression failed')
        finally:
            os.unlink(listing.name)
        directory = out
    else:
        directory = Path(source).resolve()
    value = json.loads(checked_path(directory, BROTLI_MANIFEST).read_bytes())
    if not isinstance(value, dict) or value.get('format') != 'petz-http-brotli-v1' or not isinstance(value.get('entries'), list):
        raise ValueError('Invalid brotli manifest')
    return directory, {entry.get('path'): entry for entry in value['entries'] if isinstance(entry, dict)}


def prepare(root, out, kind, brotli=None, cache=None):
    root, out = Path(root).resolve(), Path(out).resolve()
    if not root.is_dir() or root == out or root.is_relative_to(out) or out.is_relative_to(root):
        raise ValueError('Raw input and compression output must be separate directory trees')
    if kind == 'bundle':
        inventory, manifest_hash = bundle_inventory(root)
    elif kind == 'oddballz':
        from server.petz.runtime_assets import oddballz_file_records
        manifest = checked_path(root, 'manifest.json')
        manifest_hash = file_digest(manifest)
        inventory = oddballz_file_records(root)
        inventory['manifest.json'] = (manifest.stat().st_size, manifest_hash)
    elif kind == 'babyz-bundle':
        from server.petz.runtime_assets import babyz_bundle_file_records
        manifest = checked_path(root, 'manifest.json')
        manifest_hash = file_digest(manifest)
        inventory = babyz_bundle_file_records(root)
        inventory['manifest.json'] = (manifest.stat().st_size, manifest_hash)
    elif kind == 'engine':
        inventory = engine_inventory(root)
        manifest_hash = None
    elif kind == 'help':
        # The help viewer's packet (/api/native-help), from the asset directory's help/ folder.
        inventory, manifest_hash = {HELP_PACKET: None}, None
    elif kind == 'ant-model':
        from server.petz.runtime_assets import read_backyard_ant_model
        raw = read_backyard_ant_model(checked_path(root, 'model.json'))
        inventory, manifest_hash = {'model.json': (len(raw), digest(raw))}, None
    elif kind == 'horsez':
        from server.petz.horsez_assets import read_horsez_breeds_bytes
        raw = read_horsez_breeds_bytes(checked_path(root, 'breeds.json'))
        inventory, manifest_hash = {'breeds.json': (len(raw), digest(raw))}, None
    elif kind == 'voice':
        inventory, manifest_hash = voice_inventory(root), None
    elif kind == 'babyz':
        inventory, manifest_hash = babyz_inventory(root), None
    else:
        raise ValueError('Compression kind must be engine, bundle, oddballz, babyz-bundle, help, voice, ant-model, horsez or babyz')
    out.mkdir(parents=True, exist_ok=True)
    caches = [(directory, earlier(directory)) for directory in ([out] if cache is None else [out, Path(cache).resolve()])]
    entries, observed, representations = [], {}, {}
    ordered_paths, unique_raw = [], {}
    for relative, expected in sorted(inventory.items()):
        path = checked_path(root, relative)
        raw = path.read_bytes()
        identity = (len(raw), digest(raw))
        if expected is not None and identity != expected:
            raise ValueError(f'Resource size or checksum mismatch: {relative}')
        observed[relative] = identity
        ordered_paths.append((relative, identity))
        unique_raw.setdefault(identity, raw)

    def encode_one(identity):
        raw = unique_raw[identity]
        return identity, (earlier_gzip(caches, identity, raw) or gzip_bytes(raw))

    if len(unique_raw) <= 1:
        encoded_map = dict(map(encode_one, unique_raw))
    else:
        schedule = sorted(unique_raw, key=lambda item: -item[0])
        workers = min(4, len(schedule), os.cpu_count() or 1)
        with ThreadPoolExecutor(max_workers=workers) as pool:
            encoded_map = dict(pool.map(encode_one, schedule))

    for identity, raw in unique_raw.items():
        encoded = encoded_map[identity]
        representation = None
        if len(encoded) < len(raw):
            checksum = digest(encoded)
            filename = checksum + '.gz'
            atomic_write(out, filename, encoded)
            representation = {'gzip': filename, 'gzipSize': len(encoded), 'gzipSha256': checksum}
        representations[identity] = representation
    for relative, identity in ordered_paths:
        if representations[identity] is not None:
            entries.append({'path': relative, 'rawSize': identity[0], 'rawSha256': identity[1],
                            **representations[identity]})
    if brotli is not None and entries:
        directory, made = brotli_representations(root, out, [entry['path'] for entry in entries], brotli, cache)
        verified_bodies = {}
        for entry in entries:
            row = made.get(entry['path'])
            if (row is None or row.get('rawSha256') != entry['rawSha256'] or row.get('rawSize') != entry['rawSize']
                    or not isinstance(row.get('brSha256'), str) or not re.fullmatch('[a-f0-9]{64}', row['brSha256'])
                    or row.get('br') != row['brSha256'] + '.br' or type(row.get('brSize')) is not int):
                raise ValueError(f"Missing or stale brotli representation: {entry['path']}")
            identity = (row['brSize'], entry['rawSize'], entry['rawSha256'])
            if row['br'] in verified_bodies:
                if verified_bodies[row['br']] != identity:
                    raise ValueError(f"Conflicting brotli representation: {entry['path']}")
            else:
                body = checked_path(directory, row['br']).read_bytes()
                if len(body) != row['brSize'] or digest(body) != row['brSha256']:
                    raise ValueError(f"Brotli representation size or checksum mismatch: {entry['path']}")
                if directory != out and len(body) < entry['rawSize']:
                    atomic_write(out, row['br'], body)
                verified_bodies[row['br']] = identity
            if row['brSize'] >= entry['rawSize']:
                continue
            entry.update(br=row['br'], brSize=row['brSize'], brSha256=row['brSha256'])
    # Do not commit a manifest assembled across a changing asset preparation.
    for relative, identity in observed.items():
        path = checked_path(root, relative)
        if (path.stat().st_size, file_digest(path)) != identity:
            raise ValueError(f'Input changed during compression: {relative}')
    if kind == 'engine' and engine_inventory(root) != inventory:
        raise ValueError('Engine inventory changed during compression')
    if manifest_hash is not None and file_digest(checked_path(root, 'manifest.json')) != manifest_hash:
        raise ValueError('Application manifest changed during compression')
    result = {'format': FORMAT, 'kind': kind, 'entries': entries}
    if manifest_hash is not None:
        result['sourceManifestSha256'] = manifest_hash
    atomic_write(out, MANIFEST, (json.dumps(result, sort_keys=True, separators=(',', ':')) + '\n').encode())
    # The converted model travels with the Petz bundle, independently of the Oddballz game package.
    if kind == 'bundle' and (root.parent / 'backyard-ants/model.json').is_file():
        ant_brotli = brotli if brotli in (None, 'node') else Path(brotli) / 'backyard-ants'
        prepare(root.parent / 'backyard-ants', out / 'backyard-ants', 'ant-model', brotli=ant_brotli,
                cache=None if cache is None else Path(cache) / 'backyard-ants')
    if kind == 'bundle' and (root.parent / 'horsez/breeds.json').is_file():
        horsez_brotli = brotli if brotli in (None, 'node') else Path(brotli) / 'horsez'
        prepare(root.parent / 'horsez', out / 'horsez', 'horsez', brotli=horsez_brotli,
                cache=None if cache is None else Path(cache) / 'horsez')
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--kind', choices=('engine', 'bundle', 'oddballz', 'babyz-bundle', 'help', 'voice', 'ant-model', 'horsez', 'babyz'), required=True)
    parser.add_argument('--root', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--brotli', default='auto', help='node, none, a directory prepared by tools/shared/http_brotli.mjs, or auto (Node when installed)')
    parser.add_argument('--cache', type=Path, help='An earlier output directory: representations of unchanged files are taken from it')
    args = parser.parse_args()
    brotli = ('node' if shutil.which('node') else None) if args.brotli == 'auto' else None if args.brotli == 'none' else args.brotli
    if args.brotli == 'auto' and brotli is None:
        print('Node.js is not installed: gzip representations only')
    result = prepare(args.root, args.out, args.kind, brotli=brotli, cache=args.cache)
    print(f"Prepared {len(result['entries'])} gzip and {sum('br' in entry for entry in result['entries'])} brotli representations in {args.out}")


if __name__ == '__main__':
    main()
