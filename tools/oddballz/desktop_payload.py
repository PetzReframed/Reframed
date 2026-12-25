"""Materialize the local HTTP resources used by the compiled Oddballz game."""

from hashlib import sha256
import json
from pathlib import Path
import shutil

from server.petz.runtime_assets import (
    ODDBALLZ_MANIFEST_LIMIT, checked_path, oddballz_manifest_records, parse_json_bytes, read_json_bytes,
)
from server.shared.changelog import WEB_ROOT, game_root, read_changelog


def write_oddballz_payload(root: Path, bundle: Path) -> None:
    manifest = read_json_bytes(checked_path(bundle, 'manifest.json'), ODDBALLZ_MANIFEST_LIMIT)
    records = oddballz_manifest_records(parse_json_bytes(manifest))
    destination = root / 'api' / 'oddballz' / 'bundle'
    destination.mkdir(parents=True, exist_ok=True)
    for name, (size, digest) in records.items():
        path = checked_path(bundle, name)
        if not path.is_file():
            raise ValueError('Oddballz payload integrity mismatch: ' + name)
        # A physical blob is limited to 16 MiB. Publish the exact bytes checked in this read.
        with path.open('rb') as source:
            data = source.read(size + 1)
        if len(data) != size or sha256(data).hexdigest() != digest:
            raise ValueError('Oddballz payload integrity mismatch: ' + name)
        (destination / name).write_bytes(data)
    (destination / 'manifest.json').write_bytes(manifest)

    source = WEB_ROOT / 'oddballz'
    game = root / 'oddballz'
    shutil.copytree(source / 'icons', game / 'icons', dirs_exist_ok=True)
    shutil.copyfile(source / 'loading.webp', game / 'loading.webp')
    content = game / 'content'
    shutil.copytree(source / 'content' / 'help', content / 'help', dirs_exist_ok=True)
    shutil.copyfile(source / 'content' / 'status.json', content / 'status.json')
    entries = read_changelog(game_root('oddballz'))
    (content / 'changelog.json').write_text(json.dumps({'entries': entries}), encoding='utf-8')
