"""Materialize the local HTTP resources used by the compiled Oddballz game."""

import json
from pathlib import Path
import shutil

from server.petz.runtime_assets import oddballz_inventory
from server.shared.changelog import WEB_ROOT, game_root, read_changelog


def write_oddballz_payload(root: Path, bundle: Path) -> None:
    files = oddballz_inventory(bundle)
    destination = root / 'api' / 'oddballz' / 'bundle'
    destination.mkdir(parents=True, exist_ok=True)
    for name in files:
        shutil.copyfile(bundle / name, destination / name)

    source = WEB_ROOT / 'oddballz'
    game = root / 'oddballz'
    shutil.copytree(source / 'icons', game / 'icons', dirs_exist_ok=True)
    content = game / 'content'
    shutil.copytree(source / 'content' / 'help', content / 'help', dirs_exist_ok=True)
    shutil.copyfile(source / 'content' / 'status.json', content / 'status.json')
    entries = read_changelog(game_root('oddballz'))
    (content / 'changelog.json').write_text(json.dumps({'entries': entries}), encoding='utf-8')
