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
from server.shared.changelog import ChangelogError, ROOT as CHANGELOG_ROOT, read_changelog

PREFIX = 'web/content/changelog/'
# Oddballz is still in development; player notes wait until it is fully done.
# Keep this limited to its own trees so shared chooser/UI changes remain gated.
UNRELEASED_PREFIXES = ('web/oddballz/', 'resources/oddballz/')


def git(*arguments, root=ROOT):
    return subprocess.check_output(['git', *arguments], cwd=root, text=True, encoding='utf-8').strip()


def check_changes(paths, message, note_paths=None):
    """Player code/assets need a dated note, or an explicit internal-only commit explanation."""
    player = [p for p in paths if p.startswith(('web/', 'resources/'))
              and not p.startswith((PREFIX, *UNRELEASED_PREFIXES)) and p != 'web/content/changelog.json']
    notes = [p for p in (paths if note_paths is None else note_paths) if p.startswith(PREFIX) and p.endswith('.json')]
    internal = re.search(r'^Changelog:\s*none\s*[-—:]\s*\S.{9,}$', message, re.M | re.I)
    if player and not notes and not internal:
        raise ChangelogError('Player-facing files changed without a dated changelog entry. Add or update '
                             'web/content/changelog/YYYY-MM-DD.json. For an internal-only change, explain why '
                             'in a commit trailer: Changelog: none - <reason>.')


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--directory', type=Path, default=CHANGELOG_ROOT)
    parser.add_argument('--base', help='compare this commit with HEAD for missing player notes')
    parser.add_argument('--head', default='HEAD')
    parser.add_argument('--event', type=Path, help='GitHub event JSON, for push/PR change coverage')
    args = parser.parse_args(argv)
    try:
        entries = read_changelog(args.directory)
        base, head = args.base, args.head
        if args.event:
            event = json.loads(args.event.read_text(encoding='utf-8'))
            if 'pull_request' in event:
                base = event['pull_request']['base']['sha']
                head = event['pull_request']['head']['sha']
            elif event.get('before') and set(event['before']) != {'0'}:
                base, head = event['before'], event.get('after') or os.environ.get('GITHUB_SHA', 'HEAD')
        if base:
            for ref in (base, head):
                if ref != 'HEAD' and not re.fullmatch(r'[0-9a-f]{40}', ref):
                    raise ChangelogError('Change coverage requires a full commit SHA.')
            records = [row.split('\t', 1) for row in git('diff', '--name-status', '--no-renames', base, head, '--').splitlines()]
            paths = [path for _, path in records]
            note_paths = [path for status, path in records if status in ('A', 'M')]
            # Even `show -s` can run rename detection and fetch missing blobs in a
            # partial clone. The commit object already contains the full message.
            message = git('cat-file', 'commit', head).partition('\n\n')[2]
            # A push without a note is not refused (owner, 2026-11-21): the files are still checked above, and the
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
