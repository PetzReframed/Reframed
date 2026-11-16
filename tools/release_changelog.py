"""Release the pending changelog into web/content/changelog.json (the Welcome page's history).

changelog-pending.json, {"bump": "major"|"minor"|"patch", "summary": "...", "changes": [{"type": "add"|"fix"|"tweak"|
"remove", "message": "..."}, ...]}, holds the lines of the version that is not released yet; web/content/changelog.json
holds released versions only, newest first, with the same typed lines. A line in the old form, a plain string, still
reads as a tweak, with a warning, and a release writes it typed. With no pending change line this does nothing.
Otherwise the newest released version, bumped, becomes the new top entry, dated --date, and the pending file is
emptied, so a second run does nothing. The bump is the larger of "bump" and the lines' own: minor when a line adds
something, else patch (major only by hand). The same files and date always give the same bytes. --check validates both
files and writes nothing. Standard library only; no assets needed.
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
# A change line's type: something new, a fix, a change to something that was there, or something taken away.
TYPES = ('add', 'fix', 'tweak', 'remove')
# The longest summary or change line, in characters: one always fits a Discord embed (tools/publish_changelog_discord.py).
MAX_TEXT = 1000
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


def _date(value):
    if not isinstance(value, str) or not re.fullmatch(r'\d{4}-\d{2}-\d{2}', value):
        return False
    try:
        datetime.date.fromisoformat(value)
    except ValueError:
        return False
    return True


def _lines(values, where, warnings):
    """The change lines as {"type", "message"}, messages trimmed; a plain string is a tweak, with a warning."""
    if not isinstance(values, list):
        raise ChangelogError(f'{where} needs a list of change lines.')
    lines = []
    for i, value in enumerate(values):
        at = f'{where}, change {i + 1}'
        if isinstance(value, str):
            value = {'type': 'tweak', 'message': value}
            if warnings is not None:
                warnings.append(f'{at} is a plain string, read as a tweak: write {{"type": "add"|"fix"|"tweak"|"remove", "message": "..."}}.')
        if not isinstance(value, dict) or set(value) != {'type', 'message'}:
            raise ChangelogError(f'{at} needs exactly {{"type": "add"|"fix"|"tweak"|"remove", "message": "..."}}.')
        if value['type'] not in TYPES:
            raise ChangelogError(f'{at}: its type {json.dumps(value["type"])} is not add, fix, tweak or remove.')
        if not isinstance(value['message'], str) or not value['message'].strip():
            raise ChangelogError(f'{at}: its message is empty.')
        if len(value['message'].strip()) > MAX_TEXT:
            raise ChangelogError(f'{at}: its message is longer than {MAX_TEXT} characters.')
        lines.append({'type': value['type'], 'message': value['message'].strip()})
    return lines


def parse_changelog(data, name, warnings=None):
    """The released entries of a changelog (its parsed JSON), validated, newest first, with typed lines."""
    if not isinstance(data, dict) or set(data) != {'entries'} or not isinstance(data['entries'], list):
        raise ChangelogError(f'{name}: needs {{"entries": [...]}}, newest first.')
    entries, seen, above = [], set(), None
    for i, entry in enumerate(data['entries']):
        if not isinstance(entry, dict) or set(entry) != {'version', 'date', 'summary', 'changes'}:
            raise ChangelogError(f'{name}: entry {i + 1} needs exactly version, date, summary and changes.')
        version = entry['version']
        if not isinstance(version, str) or not VERSION.fullmatch(version):
            raise ChangelogError(f'{name}: entry {i + 1}: its version {json.dumps(version)} is not MAJOR.MINOR.PATCH.')
        if version in seen:
            raise ChangelogError(f'{name}: version {version} is listed twice.')
        seen.add(version)
        if not _date(entry['date']):
            raise ChangelogError(f'{name}: version {version} needs its release date (YYYY-MM-DD); '
                                 f'lines that are not released yet belong in {PENDING.name}.')
        if not isinstance(entry['summary'], str) or len(entry['summary']) > MAX_TEXT:
            raise ChangelogError(f'{name}: version {version} needs a summary of at most {MAX_TEXT} characters.')
        changes = _lines(entry['changes'], f'{name}: version {version}', warnings)
        number = tuple(map(int, version.split('.')))
        if above and (number >= above[0] or entry['date'] > above[1]):
            raise ChangelogError(f'{name}: version {version} must be lower than the entry above it and not dated after it.')
        above = number, entry['date']
        entries.append({'version': version, 'date': entry['date'], 'summary': entry['summary'], 'changes': changes})
    return entries


def parse_pending(data, name, warnings=None):
    """The pending version's bump, summary (trimmed) and typed lines, validated."""
    if (not isinstance(data, dict) or set(data) != {'bump', 'summary', 'changes'} or data['bump'] not in BUMPS
            or not isinstance(data['summary'], str) or not isinstance(data['changes'], list)):
        raise ChangelogError(f'{name}: needs exactly {{"bump": "major"|"minor"|"patch", "summary": "...", '
                             f'"changes": [{{"type": "add"|"fix"|"tweak"|"remove", "message": "..."}}, ...]}}.')
    if len(data['summary'].strip()) > MAX_TEXT:
        raise ChangelogError(f'{name}: its summary is longer than {MAX_TEXT} characters.')
    return {'bump': data['bump'], 'summary': data['summary'].strip(), 'changes': _lines(data['changes'], name, warnings)}


def read_changelog(path, warnings=None):
    return parse_changelog(_load(path), path.name, warnings)


def read_pending(path, warnings=None):
    return parse_pending(_load(path), path.name, warnings)


def bump(version, kind):
    major, minor, patch = map(int, version.split('.'))
    return {'major': f'{major + 1}.0.0', 'minor': f'{major}.{minor + 1}.0', 'patch': f'{major}.{minor}.{patch + 1}'}[kind]


def release_bump(waiting):
    """The larger of the pending "bump" and the lines' own: minor when a line adds something, else patch."""
    own = 'minor' if any(line['type'] == 'add' for line in waiting['changes']) else 'patch'
    return min(waiting['bump'], own, key=BUMPS.index)


def pending_version(entries, waiting):
    """The version a release of the pending lines makes, or None with nothing pending."""
    if not waiting['changes']:
        return None
    return bump(entries[0]['version'] if entries else '0.0.0', release_bump(waiting))


def render(entries):
    """The changelog's layout: one entry per block, one change per line, LF."""
    text = lambda value: json.dumps(value, ensure_ascii=False, separators=(',', ':'))
    blocks = []
    for entry in entries:
        head = ' {"version":%s,"date":%s,"summary":%s,"changes":[' % tuple(text(entry[key]) for key in ('version', 'date', 'summary'))
        changes = ',\n'.join('  ' + text({'type': line['type'], 'message': line['message']}) for line in entry['changes'])
        blocks.append(head + ('\n' + changes + '\n ' if changes else '') + ']}')
    return '{"entries":[\n' + ',\n'.join(blocks) + ('\n' if blocks else '') + ']}\n'


def release(changelog=CHANGELOG, pending=PENDING, date=None, check=False, warnings=None):
    """Returns the version released (with check: the one a release would make), or None with nothing pending."""
    entries, waiting = read_changelog(changelog, warnings), read_pending(pending, warnings)
    version = pending_version(entries, waiting)
    if version is None or check:
        return version
    if not _date(date):
        raise ChangelogError('--date needs a YYYY-MM-DD date.')
    # A release is never dated before the one below it (a commit made in another time zone).
    entry = {'version': version, 'date': max(date, entries[0]['date'] if entries else ''),
             'summary': waiting['summary'] or DEFAULT_SUMMARY, 'changes': waiting['changes']}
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
    warnings = []
    try:
        if not args.check and not _date(args.date):
            raise ChangelogError('--date needs a YYYY-MM-DD date (or use --check).')
        version = release(args.changelog, args.pending, args.date, args.check, warnings)
    except ChangelogError as error:
        print(f'release_changelog: {error}', file=sys.stderr)
        return 1
    for warning in warnings:
        print(f'release_changelog: warning: {warning}', file=sys.stderr)
    if args.check:
        print(f'valid; pending: {version}' if version else 'valid; nothing pending')
    else:
        print(f'released {version}' if version else 'nothing pending')
    return 0


if __name__ == '__main__':
    sys.exit(main())
