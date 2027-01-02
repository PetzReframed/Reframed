"""Validated immutable browser releases and bounded retention across image updates."""
from __future__ import annotations

from dataclasses import dataclass
import hashlib
import json
import os
import time
from pathlib import Path
import re
import shutil
import stat
import uuid

from server.shared.babyz_house import ASSET_LIMIT, is_asset_name

IDENTIFIER = re.compile(r'[a-f0-9]{64}')
FILENAME = re.compile(r'[A-Za-z0-9_.-]+')
MAX_FILES = 1024
MAX_BYTES = 256 * 1024 * 1024
CONTENT_TYPES = {
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.wasm': 'application/wasm',
    '.map': 'application/json; charset=utf-8',
    '.LICENSE': 'text/plain; charset=utf-8',
}
# Oddballz, the second game, in a release that was built with it (tools/shared/build_web_release.mjs): both entries
# or neither, every file of it named oddballz-…, its page beside index.html.
ODDBALLZ_ENTRIES = {'oddballzApp': '.js', 'oddballzStyle': '.css'}
ODDBALLZ_PREFIX = 'oddballz-'
ODDBALLZ_INDEX = 'oddballz.html'
BABYZ_RABBIT_ENTRIES = {'babyzRabbit': '.js'}


def _plain(path: Path, root: Path):
    metadata = path.lstat()
    if stat.S_ISLNK(metadata.st_mode) or getattr(metadata, 'st_file_attributes', 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT:
        raise ValueError('Release paths must not be links or reparse points')
    if not path.resolve().is_relative_to(root.resolve()):
        raise ValueError('Release path escapes its directory')
    return metadata


def _json(path, limit):
    if _plain(path, path.parent).st_size > limit:
        raise ValueError('Release metadata is too large')
    with path.open('rb') as source:
        data = source.read(limit + 1)
    if len(data) > limit:
        raise ValueError('Release metadata is too large')
    def unique(rows):
        value = {}
        for key, item in rows:
            if key in value:
                raise ValueError('Duplicate release metadata key')
            value[key] = item
        return value
    return json.loads(data, object_pairs_hook=unique), data


@dataclass(frozen=True)
class WebRelease:
    identifier: str
    root: Path
    entries: dict
    files: dict
    manifest_bytes: bytes

    def read(self, name):
        descriptor = self.files.get(name)
        if descriptor is None:
            return None
        path = self.root / name
        if _plain(path, self.root).st_size != descriptor['size']:
            raise ValueError('Published release file changed')
        with path.open('rb') as source:
            data = source.read(descriptor['size'] + 1)
        if len(data) != descriptor['size'] or hashlib.sha256(data).hexdigest() != descriptor['sha256']:
            raise ValueError('Published release file changed')
        return data, CONTENT_TYPES[Path(name).suffix]


def load_release(directory: Path, identifier: str) -> WebRelease:
    if not isinstance(identifier, str) or not IDENTIFIER.fullmatch(identifier):
        raise ValueError('Invalid release identifier')
    directory = Path(directory)
    _plain(directory, directory.parent)
    manifest_path = directory / 'manifest.json'
    manifest, raw = _json(manifest_path, 1024 * 1024)
    if hashlib.sha256(raw).hexdigest() != identifier:
        raise ValueError('Release manifest checksum mismatch')
    if not isinstance(manifest, dict) or manifest.get('format') != 'petz-web-release-v1':
        raise ValueError('Invalid release manifest')
    rows, entries = manifest.get('files'), manifest.get('entries')
    if not isinstance(rows, list) or not 1 <= len(rows) <= MAX_FILES or not isinstance(entries, dict):
        raise ValueError('Invalid release inventory')
    required = {'app': '.js', 'worker': '.js', 'voiceWorker': '.js', 'voiceWorklet': '.js', 'style': '.css'}
    if set(entries) & set(ODDBALLZ_ENTRIES):
        required |= ODDBALLZ_ENTRIES
    if set(entries) & set(BABYZ_RABBIT_ENTRIES):
        required |= BABYZ_RABBIT_ENTRIES
    if set(entries) != set(required):
        raise ValueError('Incomplete release entrypoints')
    files = {}
    total = 0
    for row in rows:
        if not isinstance(row, dict):
            raise ValueError('Invalid release file')
        name, size, digest = row.get('path'), row.get('size'), row.get('sha256')
        if (not isinstance(name, str) or not FILENAME.fullmatch(name) or name.startswith('.')
                or Path(name).suffix not in CONTENT_TYPES or name in files
                or type(size) is not int or not 0 <= size <= MAX_BYTES
                or not isinstance(digest, str) or not IDENTIFIER.fullmatch(digest)):
            raise ValueError('Invalid release file descriptor')
        total += size
        if total > MAX_BYTES:
            raise ValueError('Release is too large')
        files[name] = row
    for key, suffix in required.items():
        if not isinstance(entries[key], str) or entries[key] not in files or Path(entries[key]).suffix != suffix:
            raise ValueError('Missing release entrypoint file')
    if {p.name for p in directory.iterdir()} != set(files) | {'manifest.json'}:
        raise ValueError('Unexpected release files')
    release = WebRelease(identifier, directory, entries, files, raw)
    for name in files:
        release.read(name)
    return release


def cached_house_asset(path):
    """Previous tabs can ask for one old file. Verify that file again without loading entire houses into RAM."""
    try:
        _plain(path.parent, path.parent.parent)
        info = _plain(path, path.parent)
        if stat.S_ISREG(info.st_mode) and info.st_size <= MAX_BYTES:
            with path.open('rb') as source:
                body = source.read(info.st_size)
            if hashlib.sha256(body).hexdigest() == path.stem:
                return body
    except (OSError, ValueError):
        pass
    return None


def retain_house_assets(root, identifier, assets):
    """One copy per content address. Only the current page and two prior distinct stock pages retain files."""
    if not IDENTIFIER.fullmatch(identifier) or len(assets) > ASSET_LIMIT or not all(map(is_asset_name, assets)):
        raise ValueError('Invalid Babyz release')
    root.mkdir(parents=True, exist_ok=True)
    _plain(root, root.parent)
    index = root / 'releases.json'
    history = {}
    if index.exists():
        history, _ = _json(index, 3 * ASSET_LIMIT * 80 + 512)
        if not isinstance(history, dict) or len(history) > 3 or any(
                not IDENTIFIER.fullmatch(key) or not isinstance(files, list) or len(files) > ASSET_LIMIT
                or not all(map(is_asset_name, files)) for key, files in history.items()):
            raise ValueError('Invalid Babyz release cache')
    before = {name for files in history.values() for name in files}
    history.pop(identifier, None)
    while len(history) >= 3:
        del history[next(iter(history))]
    history[identifier] = sorted(assets)

    def store(path, data):
        temporary = root / ('.pending-' + uuid.uuid4().hex)
        try:
            with temporary.open('xb') as output:
                output.write(data)
            temporary.replace(path)
        finally:
            temporary.unlink(missing_ok=True)

    # The caller supplies verified in-memory stock files. Never cache the HTML or anything beside it.
    for name, body in assets.items():
        path = root / name
        if name not in before or not path.is_file() or path.is_symlink() or path.stat().st_size != len(body):
            store(path, body)
    store(index, json.dumps(history, separators=(',', ':')).encode('ascii'))
    retained = {name for files in history.values() for name in files}
    for name in before - retained:
        (root / name).unlink(missing_ok=True)
    return {name: root / name for name in retained - assets.keys()}


class WebReleases:
    def __init__(self, image_root: Path, archive_root: Path | None = None, keep: int = 3):
        if type(keep) is not int or not 1 <= keep <= 10:
            raise ValueError('Release retention must be between 1 and 10')
        image_root = Path(image_root)
        _plain(image_root, image_root.parent)
        current_path = image_root / 'current.json'
        current, _ = _json(current_path, 4096)
        if not isinstance(current, dict) or current.get('format') != 'petz-web-current-v1':
            raise ValueError('Invalid current release metadata')
        identifier = current.get('release')
        if not isinstance(identifier, str) or not IDENTIFIER.fullmatch(identifier):
            raise ValueError('Invalid current release identifier')
        releases_root = image_root / 'releases'
        _plain(releases_root, image_root)
        self.current = load_release(releases_root / identifier, identifier)
        self.index_path, self.index = self._page(image_root, 'index.html', ('app', 'style'))
        # Oddballz's page, when the current release was built with that game; None without it.
        self.oddballz_index_path, self.oddballz_index = (
            self._page(image_root, ODDBALLZ_INDEX, tuple(ODDBALLZ_ENTRIES)) if 'oddballzApp' in self.current.entries else (None, None))
        self.releases = {identifier: self.current}
        if archive_root is not None:
            self._archive(Path(archive_root), keep)

    def _page(self, image_root, filename, names):
        index_path = image_root / filename
        _plain(index_path, image_root)
        with index_path.open('rb') as source:
            index = source.read(1024 * 1024 + 1)
        if len(index) > 1024 * 1024:
            raise ValueError('Release index is too large')
        for name in names:
            expected = f'/releases/{self.current.identifier}/{self.current.entries[name]}'.encode()
            if index.count(expected) != 1:
                raise ValueError('Index does not select the current release')
        return index_path, index

    def _archive(self, archive_root, keep):
        archive_root.mkdir(parents=True, exist_ok=True)
        _plain(archive_root, archive_root.parent)
        destination = archive_root / self.current.identifier
        if destination.exists():
            load_release(destination, self.current.identifier)
        else:
            staging = archive_root / ('.pending-' + uuid.uuid4().hex)
            try:
                staging.mkdir()
                for name in [*self.current.files, 'manifest.json']:
                    shutil.copyfile(self.current.root / name, staging / name)
                load_release(staging, self.current.identifier)
                try:
                    staging.rename(destination)
                except OSError:
                    if not destination.is_dir():
                        raise
                    load_release(destination, self.current.identifier)
            finally:
                if staging.exists():
                    _plain(staging, archive_root)
                    shutil.rmtree(staging)
        prior = []
        for path in archive_root.iterdir():
            if path.name == self.current.identifier or not IDENTIFIER.fullmatch(path.name):
                continue
            # Invalid cache directories are never served or recursively removed.
            try:
                release = load_release(path, path.name)
            except (OSError, ValueError, TypeError, KeyError):
                continue
            prior.append((path.stat().st_mtime_ns, release))
        # Retain recently activated releases, including rollback/restarts, rather
        # than the releases most recently copied into this archive. Only directory
        # metadata changes; published module and manifest bytes stay immutable.
        current_stat = destination.stat()
        activation = max(time.time_ns(), current_stat.st_mtime_ns + 1_000_000,
                         max((stamp for stamp, _ in prior), default=0) + 1_000_000)
        os.utime(destination, ns=(current_stat.st_atime_ns, activation))
        prior.sort(key=lambda row: (row[0], row[1].identifier), reverse=True)
        for _, release in prior[:keep - 1]:
            self.releases[release.identifier] = release
        for _, release in prior[keep - 1:]:
            _plain(release.root, archive_root)
            shutil.rmtree(release.root)

    def resolve(self, path):
        match = re.fullmatch(r'/releases/([a-f0-9]{64})/([A-Za-z0-9_.-]+)', path)
        if not match:
            return None
        release = self.releases.get(match[1])
        if release is None or match[2] not in release.files:
            return None
        return release, match[2]

    def voice_worker(self, path):
        selected = self.resolve(path)
        return bool(selected and selected[1] == selected[0].entries['voiceWorker'])
