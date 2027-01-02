"""Materialize the local HTTP resources used by the packaged Babyz desktop game."""

from hashlib import sha256
import json
from pathlib import Path
import shutil

from server.petz.runtime_assets import (
    BABYZ_BUNDLE_MANIFEST_LIMIT,
    babyz_bundle_manifest_records,
    checked_path,
    parse_json_bytes,
    read_json_bytes,
)
from server.shared.babyz_house import load_stock_house
from server.shared.browser_i18n import browser_i18n_module
from server.shared.changelog import WEB_ROOT, game_root, read_changelog
from tools.petz.desktop_voice import write_desktop_voice


def _write_json(path: Path, value) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, separators=(',', ':')), encoding='utf-8')


def resolve_babyz_bundle_root(house: Path | None) -> Path | None:
    """Discover a Babyz bundle directory inside or beside a built house directory."""
    if house is None:
        return None
    base = Path(house)
    for candidate in (base / 'bundle', base.parent / 'bundle'):
        if (candidate / 'manifest.json').is_file():
            return candidate
    return None


def write_babyz_payload(root: Path, house: Path, bundle: Path | None = None) -> str:
    """Copy the verified stock Babyz house, its runtime bundle and the shared/vendor/voice files it loads."""
    routes = load_stock_house(house)
    page, _, etag, _ = routes['/babyz/']
    bundle_root = Path(bundle) if bundle is not None else resolve_babyz_bundle_root(house)
    if bundle_root is None and b'data-babyz-bundle=' in page:
        raise ValueError('Stock Babyz house requires a Babyz bundle')
    game = root / 'babyz'
    assets = game / 'assets'
    assets.mkdir(parents=True, exist_ok=True)
    (game / 'index.html').write_bytes(page)
    for route, (body, _, _, _) in routes.items():
        if route == '/babyz/':
            continue
        name = route.removeprefix('/babyz/assets/')
        (assets / name).write_bytes(body)

    if bundle_root is not None:
        manifest = read_json_bytes(checked_path(bundle_root, 'manifest.json'), BABYZ_BUNDLE_MANIFEST_LIMIT)
        records = babyz_bundle_manifest_records(parse_json_bytes(manifest))
        destination = root / 'api' / 'babyz' / 'bundle'
        destination.mkdir(parents=True, exist_ok=True)
        for name, (size, digest) in records.items():
            path = checked_path(bundle_root, name)
            if not path.is_file():
                raise ValueError('Babyz bundle payload integrity mismatch: ' + name)
            with path.open('rb') as source:
                data = source.read(size + 1)
            if len(data) != size or sha256(data).hexdigest() != digest:
                raise ValueError('Babyz bundle payload integrity mismatch: ' + name)
            (destination / name).write_bytes(data)
        (destination / 'manifest.json').write_bytes(manifest)

    icons = WEB_ROOT / 'babyz' / 'icons'
    shutil.copytree(icons, game / 'icons', dirs_exist_ok=True)
    shutil.copyfile(icons / 'favicon.ico', root / 'favicon.ico')
    shutil.copyfile(WEB_ROOT / 'babyz' / 'loading.jxl', game / 'loading.jxl')

    # Babyz loads its Picture Gallery, File Manager, Voice Rec and desktop shell from /shared/,
    # which in turn import from /vendor/ and /content/. Exclude Petz's ant model helper and
    # materialize browser-i18n.js so WebViews do not rely on JSON import attributes.
    shutil.copytree(WEB_ROOT / 'shared', root / 'shared',
                    ignore=shutil.ignore_patterns('__pycache__', 'backyard-ant-model.js'))
    (root / 'shared' / 'browser-i18n.js').write_bytes(browser_i18n_module(WEB_ROOT))
    shutil.copytree(WEB_ROOT / 'vendor', root / 'vendor',
                    ignore=shutil.ignore_patterns('__pycache__'))
    content = root / 'content'
    content.mkdir(parents=True, exist_ok=True)
    for filename in ('voice-aliases.json', 'licence.md', 'about.md'):
        shutil.copyfile(WEB_ROOT / 'content' / filename, content / filename)
    _write_json(content / 'changelog.json', {'entries': read_changelog(game_root('petz'))})

    _write_json(root / 'api/voice-engine', write_desktop_voice(root))
    return etag.strip('"')
