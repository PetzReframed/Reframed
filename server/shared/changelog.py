"""Player-facing changelog, assembled from one JSON file per calendar date."""
from __future__ import annotations

import datetime
import json
from pathlib import Path
import re

WEB_ROOT = Path(__file__).resolve().parents[2] / 'web'
# Each game has its own dated files (owner, 2026-11-21) and its own combined address, read by its own Welcome page:
# Petz 5 Reframed's are where they always were; Oddballz's are in its own content folder. Paths are below web/.
GAME_FOLDERS = {'petz': 'content/changelog', 'oddballz': 'oddballz/content/changelog'}
GAME_ROUTES = {'petz': '/content/changelog.json', 'oddballz': '/oddballz/content/changelog.json'}
ROOT = WEB_ROOT / GAME_FOLDERS['petz']
TYPES = ('add', 'fix', 'tweak', 'remove')
MAX_TEXT = 1000


class ChangelogError(ValueError):
    pass


def valid_date(value):
    if not isinstance(value, str) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}', value):
        return False
    try:
        datetime.date.fromisoformat(value)
    except ValueError:
        return False
    return True


def unique_object(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ChangelogError(f'Duplicate JSON key: {key}')
        result[key] = value
    return result


def parse_day(name, text):
    """The filename supplies the date; dates and version numbers are not repeated inside."""
    if not isinstance(name, str) or not name.endswith('.json') or not valid_date(name[:-5]):
        raise ChangelogError(f'{name}: use YYYY-MM-DD.json with a valid calendar date.')
    try:
        data = json.loads(text, object_pairs_hook=unique_object)
    except (ValueError, UnicodeError) as error:
        raise ChangelogError(f'{name}: invalid JSON ({error}).') from error
    # A day's file is its changes and nothing else: no summary (the owner dropped it on 2026-11-21), version or bump.
    if not isinstance(data, dict) or set(data) != {'changes'}:
        raise ChangelogError(f'{name}: needs exactly changes; no summary, version or bump.')
    if not isinstance(data['changes'], list) or not data['changes']:
        raise ChangelogError(f'{name}: needs at least one player-facing change.')
    changes, seen = [], set()
    for i, change in enumerate(data['changes'], 1):
        if (not isinstance(change, dict) or set(change) != {'type', 'message'}
                or change['type'] not in TYPES or not isinstance(change['message'], str)
                or not 0 < len(change['message'].strip()) <= MAX_TEXT):
            raise ChangelogError(f'{name}: change {i} needs a valid type and a nonempty message of at most {MAX_TEXT} characters.')
        item = {'type': change['type'], 'message': change['message'].strip()}
        key = item['type'], item['message']
        if key in seen:
            raise ChangelogError(f'{name}: duplicate change {i}.')
        seen.add(key)
        changes.append(item)
    return {'date': name[:-5], 'changes': changes}


def game_root(game, web_root=WEB_ROOT):
    """The folder of one game's dated files."""
    return Path(web_root) / GAME_FOLDERS[game]


def read_changelog(directory=ROOT):
    """Read dated files without modifying them or maintaining a combined file."""
    directory = Path(directory)
    if not directory.is_dir() or directory.is_symlink():
        raise ChangelogError(f'{directory}: changelog folder is missing or is a symlink.')
    entries = []
    for path in sorted(directory.iterdir(), reverse=True):
        if path.name in ('README.md', 'AGENTS.md'):
            continue
        if path.is_symlink() or not path.is_file():
            raise ChangelogError(f'{path.name}: expected a regular dated JSON file.')
        try:
            entries.append(parse_day(path.name, path.read_text(encoding='utf-8')))
        except OSError as error:
            raise ChangelogError(f'{path.name}: could not read changelog.') from error
    if not entries:
        raise ChangelogError(f'{directory}: no dated changelog entries.')
    return entries


def render_day(entry):
    return json.dumps({'changes': entry['changes']}, ensure_ascii=False, indent=2) + '\n'

