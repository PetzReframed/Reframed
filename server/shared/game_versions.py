"""Per-game version digests for browser update checks."""
from __future__ import annotations

import hashlib
import os
from pathlib import Path

ODDBALLZ_RELEASE_PREFIX = 'oddballz-'
ODDBALLZ_DRAWING_MODULES = ('art', 'ballz', 'draw', 'lnz', 'raster', 'shape', 'texture')
ODDBALLZ_SHARED_RELEASE_FILES = frozenset(('fflate.js', 'jxl_dec.wasm', 'jxl_enc.wasm', 'libarchive.wasm'))
ODDBALLZ_SHARED_WORKERS = ('browser-picture-keep-worker.js', 'browser-file-archive-worker.js')


def _feed_record(digest, label: str, value: str) -> None:
    digest.update(f'{label}\0{value}\n'.encode('utf-8'))


def _feed_file(digest, path: Path | None, label: str) -> None:
    if path is None or path.is_symlink() or not path.is_file():
        return
    digest.update(f'{label}\0'.encode('utf-8'))
    with path.open('rb') as source:
        for block in iter(lambda: source.read(1048576), b''):
            digest.update(block)
    digest.update(b'\n')


def _tree_digest(root: Path | None) -> str:
    if root is None or root.is_symlink() or not root.is_dir():
        return ''
    digest = hashlib.sha256()

    def walk(directory: str, prefix: str) -> None:
        with os.scandir(directory) as entries:
            ordered = sorted(entries, key=lambda entry: entry.name)
        for entry in ordered:
            rel = f'{prefix}/{entry.name}' if prefix else entry.name
            if entry.is_dir(follow_symlinks=False):
                walk(entry.path, rel)
            elif entry.is_file(follow_symlinks=False):
                digest.update(f'{rel}\0'.encode('utf-8'))
                with open(entry.path, 'rb') as source:
                    for block in iter(lambda: source.read(1048576), b''):
                        digest.update(block)
                digest.update(b'\n')

    walk(os.fspath(root), '')
    return digest.hexdigest()


def _normalized_release_page(raw: bytes, identifier: str) -> bytes:
    """Strip the shared release directory hash so edits to another game do not change this page's digest."""
    return raw.replace(f'/releases/{identifier}/'.encode('ascii'), b'/releases/')


def compute_game_versions(
    web_root: Path,
    *,
    releases=None,
    prepared_runtime=None,
    chooser: bool = False,
    babyz_routes=None,
    application_bundle_root: Path | None = None,
    oddballz_bundle_root: Path | None = None,
    restored_root: Path | None = None,
    widescreen_art: Path | None = None,
    ant_model: Path | None = None,
    help_packet: Path | None = None,
) -> dict[str, str]:
    """Compute one short digest per served game. A game's digest changes only when its own code or assets change."""
    web_root = Path(web_root)
    versions: dict[str, str] = {}
    shared_digest = vendor_digest = None

    def source_shared() -> tuple[str, str]:
        nonlocal shared_digest, vendor_digest
        if shared_digest is None:
            shared_digest = _tree_digest(web_root / 'shared')
            vendor_digest = _tree_digest(web_root / 'vendor')
        return shared_digest, vendor_digest

    petz = hashlib.sha256()
    if releases is not None:
        for name, row in sorted(releases.current.files.items()):
            if not name.startswith(ODDBALLZ_RELEASE_PREFIX) and not name.endswith('.map'):
                _feed_record(petz, 'release:' + name, row['sha256'])
        page = _normalized_release_page(releases.index, releases.current.identifier)
        _feed_record(petz, 'index', hashlib.sha256(page).hexdigest())
        _feed_file(petz, web_root / 'petz' / 'browser-capabilities.js', 'petz/browser-capabilities.js')
        _feed_file(petz, web_root / 'shared' / 'xp-window.css', 'shared/xp-window.css')
    else:
        _feed_record(petz, 'petz', _tree_digest(web_root / 'petz'))
        shared_hash, vendor_hash = source_shared()
        _feed_record(petz, 'shared', shared_hash)
        _feed_record(petz, 'vendor', vendor_hash)
        for module in ODDBALLZ_DRAWING_MODULES:
            _feed_file(petz, web_root / 'oddballz' / f'{module}.js', f'oddballz/{module}.js')
    _feed_record(petz, 'content', _tree_digest(web_root / 'content'))
    _feed_record(petz, 'icons', _tree_digest(web_root / 'icons'))
    if prepared_runtime is not None:
        for row in sorted(prepared_runtime.manifest.get('files', ()), key=lambda item: item['path']):
            if not row['path'].startswith(('oddballz/', 'babyz/')):
                _feed_record(petz, 'asset:' + row['path'], row['sha256'])
    else:
        if application_bundle_root is not None:
            _feed_file(petz, application_bundle_root / 'manifest.json', 'bundle/manifest.json')
        _feed_file(petz, help_packet, 'help')
        if restored_root is not None:
            _feed_file(petz, restored_root / 'rooms.json', 'restored/rooms.json')
        _feed_file(petz, ant_model, 'ant-model')
        _feed_record(petz, 'widescreen', _tree_digest(widescreen_art))
    versions['petz'] = petz.hexdigest()[:20]

    if chooser:
        oddballz = hashlib.sha256()
        if releases is not None and releases.oddballz_index is not None:
            for name, row in sorted(releases.current.files.items()):
                if (name.startswith(ODDBALLZ_RELEASE_PREFIX) or name in ODDBALLZ_SHARED_RELEASE_FILES) and not name.endswith('.map'):
                    _feed_record(oddballz, 'release:' + name, row['sha256'])
            page = _normalized_release_page(releases.oddballz_index, releases.current.identifier)
            _feed_record(oddballz, 'index', hashlib.sha256(page).hexdigest())
            for worker in ODDBALLZ_SHARED_WORKERS:
                _feed_file(oddballz, web_root / 'shared' / worker, 'shared/' + worker)
            _feed_record(oddballz, 'oddballz/content', _tree_digest(web_root / 'oddballz' / 'content'))
            _feed_record(oddballz, 'oddballz/icons', _tree_digest(web_root / 'oddballz' / 'icons'))
        else:
            _feed_record(oddballz, 'oddballz', _tree_digest(web_root / 'oddballz'))
            shared_hash, vendor_hash = source_shared()
            _feed_record(oddballz, 'shared', shared_hash)
            _feed_record(oddballz, 'vendor', vendor_hash)
            _feed_file(oddballz, web_root / 'content' / 'ui-en.json', 'content/ui-en.json')
        if prepared_runtime is not None:
            for row in sorted(prepared_runtime.manifest.get('files', ()), key=lambda item: item['path']):
                if row['path'].startswith('oddballz/'):
                    _feed_record(oddballz, 'asset:' + row['path'], row['sha256'])
        elif oddballz_bundle_root is not None:
            _feed_file(oddballz, oddballz_bundle_root / 'manifest.json', 'oddballz/manifest.json')
        versions['oddballz'] = oddballz.hexdigest()[:20]

    if babyz_routes and '/babyz/' in babyz_routes:
        versions['babyz'] = babyz_routes['/babyz/'][2].strip('"')[:20]

    return versions
