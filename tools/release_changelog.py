"""Release the pending changelog into web/content/changelog.json (the Welcome page's history).

changelog-pending.json, {"bump": "major"|"minor"|"patch", "summary": "...", "changes": ["...", ...]}, holds the lines
of the version that is not released yet; web/content/changelog.json holds released versions only, newest first.
With no pending change line this does nothing. Otherwise the newest released version, bumped, becomes the new top
entry, dated --date, and the pending file is emptied, so a second run does nothing. The same files and date always
give the same bytes. --check validates both files and writes nothing. Standard library only; no assets needed.
"""
from __future__ import annotations
import argparse
import datetime
import json
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
CHANGELOG = ROOT / 'web/content/changelog.json'
PENDING = ROOT / 'changelog-pending.json'
VERSION = re.compile(r'(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)')
BUMPS = ('major', 'minor', 'patch')
DEFAULT_SUMMARY = 'Fixes and improvements.'
EMPTY_PENDING = '{"bump":"patch","summary":"","changes":[]}\n'


class ChangelogError(ValueError):
    pass


def _load(path):
    try:
        return json.loads(path.read_text(encoding='utf-8'))
    except OSError as error:
        raise ChangelogError(f'{path.name}: cannot read it ({error.strerror}).')
    except ValueError as error:
        raise ChangelogError(f'{path.name}: not valid JSON ({error}).')


def _lines(value):
    return isinstance(value, list) and all(isinstance(line, str) for line in value)


def _date(value):
    if not isinstance(value, str) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}', value):
        return False
    try:
        datetime.date.fromisoformat(value)
    except ValueError:
        return False
    return True


def read_changelog(path):
    data = _load(path)
    if not isinstance(data, dict) or set(data) != {'entries'} or not isinstance(data['entries'], list):
        raise ChangelogError(f'{path.name}: needs {{"entries": [...]}}, newest first.')
    above = None
    for i, entry in enumerate(data['entries']):
        if not isinstance(entry, dict) or set(entry) != {'version', 'date', 'summary', 'changes'}:
            raise ChangelogError(f'{path.name}: entry {i + 1} needs exactly version, date, summary and changes.')
        version = entry['version']
        if not isinstance(version, str) or not VERSION.fullmatch(version):
            raise ChangelogError(f'{path.name}: entry {i + 1}: its version {json.dumps(version)} is not MAJOR.MINOR.PATCH.')
        if not _date(entry['date']):
            raise ChangelogError(f'{path.name}: version {version} needs its release date (YYYY-MM-DD); '
                                 f'lines that are not released yet belong in {PENDING.name}.')
        if not isinstance(entry['summary'], str) or not _lines(entry['changes']):
            raise ChangelogError(f'{path.name}: version {version} needs a summary and a list of change lines.')
        number = tuple(map(int, version.split('.')))
        if above and (number >= above[0] or entry['date'] > above[1]):
            raise ChangelogError(f'{path.name}: version {version} must be lower than the entry above it and not dated after it.')
        above = number, entry['date']
    return data['entries']


def read_pending(path):
    data = _load(path)
    if (not isinstance(data, dict) or set(data) != {'bump', 'summary', 'changes'} or data['bump'] not in BUMPS
            or not isinstance(data['summary'], str) or not _lines(data['changes'])):
        raise ChangelogError(f'{path.name}: needs exactly {{"bump": "major"|"minor"|"patch", "summary": "...", "changes": ["...", ...]}}.')
    return data


def bump(version, kind):
    major, minor, patch = map(int, version.split('.'))
    return {'major': f'{major + 1}.0.0', 'minor': f'{major}.{minor + 1}.0', 'patch': f'{major}.{minor}.{patch + 1}'}[kind]


def render(entries):
    """The changelog's layout: one entry per block, one change per line, LF."""
    text = lambda value: json.dumps(value, ensure_ascii=False)
    blocks = []
    for entry in entries:
        head = ' {"version":%s,"date":%s,"summary":%s,"changes":[' % tuple(text(entry[key]) for key in ('version', 'date', 'summary'))
        changes = ',\n'.join('  ' + text(line) for line in entry['changes'])
        blocks.append(head + ('\n' + changes + '\n ' if changes else '') + ']}')
    return '{"entries":[\n' + ',\n'.join(blocks) + ('\n' if blocks else '') + ']}\n'


def release(changelog=CHANGELOG, pending=PENDING, date=None, check=False):
    """Returns the version released (with check: the one a release would make), or None with nothing pending."""
    entries, waiting = read_changelog(changelog), read_pending(pending)
    changes = [line.strip() for line in waiting['changes'] if line.strip()]
    if not changes:
        return None
    top = entries[0] if entries else {'version': '0.0.0', 'date': ''}
    version = bump(top['version'], waiting['bump'])
    if check:
        return version
    if not _date(date):
        raise ChangelogError('--date needs a YYYY-MM-DD date.')
    # A release is never dated before the one below it (a commit made in another time zone).
    entry = {'version': version, 'date': max(date, top['date']), 'summary': waiting['summary'].strip() or DEFAULT_SUMMARY, 'changes': changes}
    changelog.write_bytes(render([entry] + entries).encode('utf-8'))
    pending.write_bytes(EMPTY_PENDING.encode('utf-8'))
    return version


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--date', help="the release date, YYYY-MM-DD (in CI the pushed commit's own date)")
    parser.add_argument('--check', action='store_true', help='validate both files and write nothing')
    parser.add_argument('--changelog', type=Path, default=CHANGELOG)
    parser.add_argument('--pending', type=Path, default=PENDING)
    args = parser.parse_args(argv)
    try:
        if not args.check and not _date(args.date):
            raise ChangelogError('--date needs a YYYY-MM-DD date (or use --check).')
        version = release(args.changelog, args.pending, args.date, args.check)
    except ChangelogError as error:
        print(f'release_changelog: {error}', file=sys.stderr)
        return 1
    if args.check:
        print(f'valid; pending: {version}' if version else 'valid; nothing pending')
    else:
        print(f'released {version}' if version else 'nothing pending')
    return 0


if __name__ == '__main__':
    sys.exit(main())
