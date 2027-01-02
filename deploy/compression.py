"""Verified offline gzip and brotli representations and HTTP content-coding negotiation."""
from __future__ import annotations

import gzip
import hashlib
import io
import json
from pathlib import Path, PurePosixPath
import re
import zlib


MANIFEST = 'http-compression.json'
HEX = re.compile(r'[a-f0-9]{64}')
MAX_BYTES = 256 * 1024 * 1024


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def negotiate_encoding(value, gzip_available, br_available=False):
    """Return br/gzip/identity, or None when no available coding is accepted. Brotli wins a tie with gzip."""
    if value is None or not value.strip():
        return 'identity'
    qualities = {}
    for item in value.split(','):
        pieces = [piece.strip() for piece in item.split(';')]
        coding = pieces[0].lower()
        if not re.fullmatch(r"[!#$%&'*+.^_`|~0-9a-z-]+", coding):
            continue
        quality = 1.0
        if len(pieces) > 1:
            match = re.fullmatch(r'q=(0(?:\.[0-9]{0,3})?|1(?:\.0{0,3})?)', pieces[1], re.I)
            quality = float(match[1]) if len(pieces) == 2 and match else 0.0
        qualities[coding] = min(quality, qualities.get(coding, 1.0))
    compressed = qualities.get('gzip', qualities.get('*', 0.0)) if gzip_available else 0.0
    brotli = qualities.get('br', qualities.get('*', 0.0)) if br_available else 0.0
    identity = qualities.get('identity', 0.0 if qualities.get('*') == 0 else 1.0)
    if brotli > 0 and brotli >= compressed and brotli >= identity:
        return 'br'
    if compressed > 0 and compressed >= identity:
        return 'gzip'
    return 'identity' if identity > 0 else None


def source_path(root, relative):
    if (not isinstance(relative, str) or not relative or '\\' in relative
            or PurePosixPath(relative).is_absolute() or '..' in PurePosixPath(relative).parts
            or PurePosixPath(relative).as_posix() != relative):
        raise ValueError('Invalid compression path')
    path = root / relative
    if path.is_symlink() or not path.resolve().is_relative_to(root) or not path.is_file():
        raise ValueError(f'Compression file escapes its root or is missing: {relative}')
    return path


def read_bounded(path, limit):
    if path.stat().st_size > limit:
        raise ValueError(f'Compression input exceeds size limit: {path.name}')
    with path.open('rb') as stream:
        data = stream.read(limit + 1)
    if len(data) > limit:
        raise ValueError('Compression input changed beyond size limit')
    return data


def unique_object(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError('Duplicate compression manifest field')
        result[key] = value
    return result


class CompressionIndex:
    def __init__(self, raw_root, encoded_root, kind):
        raw_root, encoded_root = Path(raw_root).resolve(), Path(encoded_root).resolve()
        manifest = source_path(encoded_root, MANIFEST)
        value = json.loads(read_bounded(manifest, 8 * 1024 * 1024), object_pairs_hook=unique_object)
        if (not isinstance(value, dict) or value.get('format') != 'petz-http-compression-v1'
                or kind not in ('engine', 'bundle', 'oddballz', 'babyz-bundle', 'help', 'voice', 'ant-model', 'horsez', 'babyz') or value.get('kind') != kind
                or not isinstance(value.get('entries'), list) or len(value['entries']) > 10000):
            raise ValueError('Invalid compression manifest')
        if kind in ('bundle', 'oddballz', 'babyz-bundle'):
            manifest_limit = (8 if kind == 'babyz-bundle' else 4 if kind == 'oddballz' else 1) * 1024 * 1024
            source = read_bounded(source_path(raw_root, 'manifest.json'), manifest_limit)
            if value.get('sourceManifestSha256') != sha256(source):
                raise ValueError('Compression belongs to a different application manifest')
        records = {}
        for entry in value['entries']:
            if not isinstance(entry, dict):
                raise ValueError('Invalid compression descriptor')
            brotli = 'br' in entry
            for name in ('rawSha256', 'gzipSha256', *(['brSha256'] if brotli else [])):
                if not isinstance(entry.get(name), str) or not HEX.fullmatch(entry[name]):
                    raise ValueError('Invalid compression checksum')
            if any(type(entry.get(name)) is not int or not 0 < entry[name] <= MAX_BYTES
                   for name in ('rawSize', 'gzipSize', *(['brSize'] if brotli else []))) or entry['gzipSize'] >= entry['rawSize']:
                raise ValueError('Invalid compression size')
            if brotli and (entry['brSize'] >= entry['rawSize'] or entry['br'] != entry['brSha256'] + '.br'):
                raise ValueError('Invalid brotli representation descriptor')
            path = source_path(raw_root, entry.get('path'))
            if kind == 'engine':
                if path.suffix not in ('.js', '.css', '.html', '.wasm') or path.name == 'browser-i18n.js':
                    raise ValueError('Ineligible compressed engine input')
            elif kind == 'oddballz':
                if entry['path'] not in ('manifest.json', entry['rawSha256'] + '.bin'):
                    raise ValueError('Ineligible compressed Oddballz input')
            elif kind == 'babyz-bundle':
                if entry['path'] not in ('manifest.json', entry['rawSha256'] + '.bin'):
                    raise ValueError('Ineligible compressed Babyz bundle input')
            elif kind == 'help':
                if entry['path'] != 'petz5-help.json':
                    raise ValueError('Ineligible compressed help input')
            elif kind == 'ant-model':
                if entry['path'] != 'model.json':
                    raise ValueError('Ineligible compressed Back Yard ant model input')
            elif kind == 'horsez':
                if entry['path'] != 'breeds.json':
                    raise ValueError('Ineligible compressed Horsez breeds input')
            elif kind == 'voice':
                if not entry['path'].startswith('vosk/'):
                    raise ValueError('Ineligible compressed voice input')
            elif kind == 'babyz':
                if entry['path'] != 'index.html' and not re.fullmatch(
                        'assets/' + entry['rawSha256'] + r'\.(?:js|mjs|css|json)', entry['path']):
                    raise ValueError('Ineligible compressed Babyz input')
            elif entry['path'] not in (entry['rawSha256'] + '.json', entry['rawSha256'] + '.bin'):
                raise ValueError('Compressed bundle input is not content-addressed')
            if entry.get('gzip') != entry['gzipSha256'] + '.gz':
                raise ValueError('Compressed representation is not content-addressed')
            encoded = source_path(encoded_root, entry['gzip'])
            key = path.resolve()
            if key in records:
                raise ValueError('Duplicate compressed source path')
            raw, body = read_bounded(path, entry['rawSize']), read_bounded(encoded, entry['gzipSize'])
            if (len(raw) != entry['rawSize'] or sha256(raw) != entry['rawSha256']
                    or len(body) != entry['gzipSize'] or sha256(body) != entry['gzipSha256']):
                raise ValueError('Compression file size or checksum mismatch')
            try:
                with gzip.GzipFile(fileobj=io.BytesIO(body)) as stream:
                    decoded = stream.read(entry['rawSize'] + 1)
            except (OSError, EOFError, zlib.error) as error:
                raise ValueError('Invalid gzip representation') from error
            if decoded != raw:
                raise ValueError('Compressed representation does not match its raw source')
            codings = {'gzip': (encoded, entry['gzipSize'], entry['gzipSha256'], stamp(encoded))}
            if brotli:
                # Python cannot decode brotli: tools/shared/http_brotli.mjs decoded this representation and compared it
                # with the raw file when it made it (and does so again with --verify). Here it must be exactly the
                # file that tool recorded for exactly this raw file.
                compact = source_path(encoded_root, entry['br'])
                packed = read_bounded(compact, entry['brSize'])
                if len(packed) != entry['brSize'] or sha256(packed) != entry['brSha256']:
                    raise ValueError('Compression file size or checksum mismatch')
                codings['br'] = (compact, entry['brSize'], entry['brSha256'], stamp(compact))
            records[key] = (path, entry['rawSize'], entry['rawSha256'], stamp(path), codings)
        self.records = records
        self.encoded_root = encoded_root
        self.kind = kind

    def transfer_sizes(self, accepted):
        """{file name: bytes on the wire} of every prepared file for a request's Accept-Encoding value."""
        sizes = {}
        for path, raw_size, _, _, codings in self.records.values():
            coding = negotiate_encoding(accepted, True, 'br' in codings)
            sizes[path.name] = raw_size if coding in (None, 'identity') else codings[coding][1]
        return sizes

    def codings(self, path):
        """The content codings prepared for path (besides identity)."""
        record = self.records.get(Path(path).resolve())
        return () if record is None else tuple(record[4])

    def encoded_body(self, path, raw, coding='gzip'):
        record = self.records.get(Path(path).resolve())
        if record is None or coding not in record[4]:
            return None
        _, raw_size, raw_hash, _, codings = record
        encoded, encoded_size, encoded_hash, _ = codings[coding]
        # A live source edit must never serve its previous prepared representation.
        if len(raw) != raw_size or sha256(raw) != raw_hash:
            return None
        if encoded.is_symlink() or encoded.resolve().parent != self.encoded_root:
            return None
        try:
            body = read_bounded(encoded, encoded_size)
        except (OSError, ValueError):
            return None
        return body if len(body) == encoded_size and sha256(body) == encoded_hash else None

    def verified_body(self, path, coding):
        """(body, its SHA-256) of a representation ('identity' is the raw file) without hashing it again.

        Every file was hashed (and gzip decoded) when this index was made. A request trusts that as long as the raw
        file and the representation still have the size and modification time they had then; otherwise None, and
        the caller serves the file as an unprepared one. For immutable content-addressed files, whose raw bytes
        would otherwise be hashed on every request."""
        record = self.records.get(Path(path).resolve())
        if record is None or (coding != 'identity' and coding not in record[4]):
            return None
        source, raw_size, raw_hash, raw_stamp, codings = record
        target, size, digest, known = (source, raw_size, raw_hash, raw_stamp) if coding == 'identity' else codings[coding]
        try:
            if stamp(source) != raw_stamp or stamp(target) != known or target.is_symlink():
                return None
            body = read_bounded(target, size)
        except (OSError, ValueError):
            return None
        return (body, digest) if len(body) == size else None


def stamp(path):
    status = path.stat()
    return status.st_size, status.st_mtime_ns
