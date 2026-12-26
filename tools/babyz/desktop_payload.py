"""Materialize the local HTTP resources used by the packaged Babyz desktop game."""

import json
from pathlib import Path
import shutil

from server.shared.babyz_house import load_stock_house
from server.shared.browser_i18n import browser_i18n_module
from server.shared.changelog import WEB_ROOT, game_root, read_changelog
from tools.petz.desktop_voice import write_desktop_voice


def _write_json(path: Path, value) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, separators=(',', ':')), encoding='utf-8')


def write_babyz_payload(root: Path, house: Path) -> str:
    """Copy the verified stock Babyz house and the shared/vendor/voice files it loads."""
    routes = load_stock_house(house)
    page, _, etag, _ = routes['/babyz/']
    game = root / 'babyz'
    assets = game / 'assets'
    assets.mkdir(parents=True, exist_ok=True)
    (game / 'index.html').write_bytes(page)
    for route, (body, _, _, _) in routes.items():
        if route == '/babyz/':
            continue
        name = route.removeprefix('/babyz/assets/')
        (assets / name).write_bytes(body)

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
    shutil.copyfile(WEB_ROOT / 'content' / 'voice-aliases.json', content / 'voice-aliases.json')
    _write_json(content / 'changelog.json', {'entries': read_changelog(game_root('petz'))})

    _write_json(root / 'api/voice-engine', write_desktop_voice(root))
    return etag.strip('"')
