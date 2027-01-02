"""Materialize the local HTTP resources used by the packaged Image Maker desktop application."""

from hashlib import sha256
import json
import os
from pathlib import Path
import re
import shutil

from server.petz.runtime_assets import (
    BABYZ_BUNDLE_MANIFEST_LIMIT,
    ODDBALLZ_MANIFEST_LIMIT,
    babyz_bundle_manifest_records,
    checked_path,
    oddballz_manifest_records,
    parse_json_bytes,
    read_json_bytes,
)
from server.shared.browser_i18n import browser_i18n_module
from server.shared.changelog import WEB_ROOT
from tools.babyz.desktop_payload import resolve_babyz_bundle_root

ROOT = WEB_ROOT.parent


def _write_json(path: Path, value) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, separators=(',', ':')), encoding='utf-8')


def _copy_verified_bundle(bundle_root: Path, destination: Path, limit: int, parse_records, label: str) -> None:
    manifest = read_json_bytes(checked_path(bundle_root, 'manifest.json'), limit)
    records = parse_records(parse_json_bytes(manifest))
    destination.mkdir(parents=True, exist_ok=True)
    for name, (size, digest) in records.items():
        path = checked_path(bundle_root, name)
        if not path.is_file():
            raise ValueError(f'{label} payload integrity mismatch: {name}')
        with path.open('rb') as source:
            data = source.read(size + 1)
        if len(data) != size or sha256(data).hexdigest() != digest:
            raise ValueError(f'{label} payload integrity mismatch: {name}')
        (destination / name).write_bytes(data)
    (destination / 'manifest.json').write_bytes(manifest)


_DEPENDENCY_LITERAL = re.compile(
    r"""['"]((?:\.{1,2}/|/(?:petz|oddballz|babyz|shared|vendor)/)[^'"\r\n]+)['"]"""
)


def _stage_image_maker_web_tree(root: Path) -> None:
    """Copy Image Maker's static tree, shared/vendor files, and transitive module/WASM dependencies."""
    seed_files: set[Path] = set()
    for path in (WEB_ROOT / 'petz' / 'image').rglob('*'):
        if path.is_file() and '__pycache__' not in path.parts and path.suffix != '.html':
            seed_files.add(path.resolve())
    for folder, skip in ((WEB_ROOT / 'shared', {'backyard-ant-model.js'}), (WEB_ROOT / 'vendor', set())):
        for path in folder.rglob('*'):
            if path.is_file() and '__pycache__' not in path.parts and path.name not in skip and path.suffix != '.html':
                seed_files.add(path.resolve())

    web_root_resolved = WEB_ROOT.resolve()
    staged: set[Path] = set()
    pending = sorted(seed_files)
    while pending:
        source = pending.pop()
        if source in staged:
            continue
        staged.add(source)
        if source.suffix in ('.js', '.mjs'):
            text = source.read_text(encoding='utf-8')
            for raw in _DEPENDENCY_LITERAL.findall(text):
                clean = raw.split('?', 1)[0].split('#', 1)[0]
                if not clean:
                    continue
                if clean.startswith('/'):
                    candidate = Path(os.path.normpath(web_root_resolved / clean.lstrip('/'))).resolve()
                else:
                    candidate = Path(os.path.normpath(source.parent / clean)).resolve()
                if (
                    candidate not in staged
                    and candidate.is_relative_to(web_root_resolved)
                    and candidate.is_file()
                    and candidate.suffix != '.html'
                    and '__pycache__' not in candidate.parts
                ):
                    pending.append(candidate)

    for source in sorted(staged):
        rel = source.relative_to(web_root_resolved)
        target = root / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source, target)

    (root / 'shared' / 'browser-i18n.js').write_bytes(browser_i18n_module(WEB_ROOT))


def write_image_maker_payload(root: Path, runtime) -> tuple[str, bool]:
    """Copy Image Maker's entry page, cross-game modules, and verified Petz, Oddballz and Babyz bundles."""
    if runtime is None or runtime.application_bundle_root is None or not runtime.application_bundle_root.is_dir():
        raise ValueError('Image Maker desktop payload requires prepared Petz runtime assets')

    page_source = WEB_ROOT / 'petz' / 'image' / 'index.html'
    page_bytes = page_source.read_bytes()
    entry_dir = root / 'tools' / 'image-maker'
    entry_dir.mkdir(parents=True, exist_ok=True)
    (entry_dir / 'index.html').write_bytes(page_bytes)

    _stage_image_maker_web_tree(root)

    content = root / 'content'
    content.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(WEB_ROOT / 'content' / 'ui-en.json', content / 'ui-en.json')

    desktop_icon = ROOT / 'desktop' / 'icons' / 'image-maker.ico'
    favicon_source = desktop_icon if desktop_icon.is_file() else WEB_ROOT / 'icons' / 'favicon.ico'
    shutil.copyfile(favicon_source, root / 'favicon.ico')

    petz_bundle = root / 'api' / 'native-application'
    shutil.copytree(runtime.application_bundle_root, petz_bundle)
    sizes = {path.name: path.stat().st_size for path in petz_bundle.iterdir()}
    _write_json(
        petz_bundle / 'sizes.json',
        {'format': 'petz-native-application-sizes-v1', 'coding': 'identity', 'files': sizes},
    )
    if getattr(runtime, 'horsez_breeds', None) is not None:
        horsez_packet = root / 'api' / 'petz' / 'horsez' / 'breeds.json'
        horsez_packet.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(runtime.horsez_breeds, horsez_packet)
    if runtime.restored_rooms_root is not None:
        shutil.copytree(runtime.restored_rooms_root, root / 'petz' / 'restored-rooms')
    if (runtime.root / 'notices').is_dir():
        shutil.copytree(runtime.root / 'notices', root / 'notices', dirs_exist_ok=True)

    has_oddballz = runtime.oddballz_bundle_root is not None
    if has_oddballz:
        _copy_verified_bundle(
            runtime.oddballz_bundle_root,
            root / 'api' / 'oddballz' / 'bundle',
            ODDBALLZ_MANIFEST_LIMIT,
            oddballz_manifest_records,
            'Oddballz',
        )

    babyz_bundle = runtime.babyz_bundle_root or resolve_babyz_bundle_root(runtime.babyz_house_root)
    has_babyz = babyz_bundle is not None
    if has_babyz:
        _copy_verified_bundle(
            babyz_bundle,
            root / 'api' / 'babyz' / 'bundle',
            BABYZ_BUNDLE_MANIFEST_LIMIT,
            babyz_bundle_manifest_records,
            'Babyz',
        )

    cross_game = has_oddballz and has_babyz
    return sha256(page_bytes).hexdigest(), cross_game
