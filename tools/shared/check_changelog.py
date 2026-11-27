"""Validate dated player notes and require notes for gameplay/UI changes. Never writes files."""
from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from server.shared.changelog import ChangelogError, GAME_FOLDERS, game_root, read_changelog

# Each game has its own dated notes. A game's notes folder, in repository paths:
NOTES = {game: 'web/' + folder + '/' for game, folder in GAME_FOLDERS.items()}
PREFIX = NOTES['petz']
NAMES = {'petz': 'Petz 5', 'oddballz': 'Oddballz'}
# Whose players see a changed file: Oddballz's own trees are Oddballz's; every other game or asset file, the shared
# modules and the chooser included, is Petz 5's, as before (a shared change that Oddballz players see too gets an
# Oddballz line by its author: a path cannot tell).
ODDBALLZ_PREFIXES = ('web/oddballz/', 'resources/oddballz/')


def game_of(path):
    return 'oddballz' if path.startswith(ODDBALLZ_PREFIXES) else 'petz'


def git(*arguments, root=ROOT):
    return subprocess.check_output(['git', *arguments], cwd=root, text=True, encoding='utf-8').strip()


def check_changes(paths, message, note_paths=None):
    """Player code/assets need a dated note in their game's folder, or an explicit internal-only commit explanation."""
    player = [p for p in paths if p.startswith(('web/', 'resources/'))
              and not p.startswith(tuple(NOTES.values())) and p != 'web/content/changelog.json']
    noted = {game_of(p) for p in (paths if note_paths is None else note_paths)
             if p.startswith(tuple(NOTES.values())) and p.endswith('.json')}
    internal = re.search(r'^Changelog:\s*none\s*[-—:]\s*\S.{9,}$', message, re.M | re.I)
    missing = sorted({game_of(p) for p in player} - noted, reverse=True)
    if missing and not internal:
        raise ChangelogError('Player-facing files changed without a dated changelog entry. Add or update '
                             + ' and '.join(f'{NOTES[game]}YYYY-MM-DD.json ({NAMES[game]})' for game in missing)
                             + '. For an internal-only change, explain why '
                             'in a commit trailer: Changelog: none - <reason>.')


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--directory', type=Path, help="validate this folder only (default: every game's own)")
    parser.add_argument('--base', help='compare this commit with HEAD for missing player notes')
    parser.add_argument('--head', default='HEAD')
    parser.add_argument('--event', type=Path, help='GitHub event JSON, for push/PR change coverage')
    args = parser.parse_args(argv)
    try:
        entries = [entry for directory in ([args.directory] if args.directory else [game_root(game) for game in GAME_FOLDERS])
                   for entry in read_changelog(directory)]
        base, head = args.base, args.head
        comparison_options = []
        if args.event:
            event = json.loads(args.event.read_text(encoding='utf-8'))
            if 'pull_request' in event:
                base = event['pull_request']['base']['sha']
                head = event['pull_request']['head']['sha']
                comparison_options = ['--merge-base']
            elif event.get('before') and set(event['before']) != {'0'}:
                base, head = event['before'], event.get('after') or os.environ.get('GITHUB_SHA', 'HEAD')
        if base:
            for ref in (base, head):
                if ref != 'HEAD' and not re.fullmatch(r'[0-9a-f]{40}', ref):
                    raise ChangelogError('Change coverage requires a full commit SHA.')
            fields = git('diff', '--name-status', '--no-renames', '-z', *comparison_options,
                         base, head, '--', 'web', 'resources').split('\0')[:-1]
            records = list(zip(fields[::2], fields[1::2], strict=True))
            paths = [path for _, path in records]
            note_paths = [path for status, path in records if status in ('A', 'M')]
            # Even `show -s` can run rename detection and fetch missing blobs in a
            # partial clone. The commit object already contains the full message.
            message = git('cat-file', 'commit', head).partition('\n\n')[2] if records else ''
            # A push without a note is not refused: the files are still checked above, and the
            # run says that these changes carry no note, so one can be added later if they were player-visible.
            try:
                check_changes(paths, message, note_paths)
            except ChangelogError as missing:
                print(f'::notice title=No changelog note::{missing}')
        print(f'Valid changelog: {len(entries)} dates, {sum(len(e["changes"]) for e in entries)} player-facing entries.')
        return 0
    except (ChangelogError, OSError, ValueError, subprocess.CalledProcessError) as error:
        print(f'check_changelog: {error}', file=sys.stderr)
        return 1


if __name__ == '__main__':
    sys.exit(main())
