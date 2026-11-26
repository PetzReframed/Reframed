"""Decide whether changed paths require production image checks or publication."""
from __future__ import annotations

import argparse
import ast
import json
import os
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
IMAGE_WORKFLOW = '.github/workflows/game-container.yml'
# Changed files that cannot reach the image job. Everything else outside tests/ can.
UNRELATED = ('.github/dependabot.yml', '.gitignore', '.env.example', 'AGENTS.md', 'README.md', 'start.ps1')
# Folders whose files cannot reach it either: the documentation and its wiki converter, which .dockerignore leaves out.
UNRELATED_FOLDERS = ('docs/', '.github/wiki/')
UNRELATED_WORKFLOWS = ('.github/workflows/game-runtime-private.yml', '.github/workflows/mods-upgrade.yml',
                       '.github/workflows/oddballz-playpen.yml', '.github/workflows/petz-file-backup.yml',
                       '.github/workflows/reviewed-mod-room.yml', '.github/workflows/wiki.yml')


def imported(path, root):
    """The files under tests/ that the Python or JavaScript test file `path` imports (as written, without running it)."""
    file = root / path
    found = {parent + '/__init__.py' for parent in map(Path.as_posix, Path(path).parents) if parent.startswith('tests')}
    if path.endswith('.py'):
        package = Path(path).parent.parts
        for node in ast.walk(ast.parse(file.read_text(encoding='utf-8'))):
            if isinstance(node, ast.Import):
                names = [alias.name for alias in node.names]
            elif isinstance(node, ast.ImportFrom):
                base = list(package[:len(package) - node.level + 1]) if node.level else []
                module = '.'.join(base + ([node.module] if node.module else []))
                names = [module] + [module + '.' + alias.name for alias in node.names]
            else:
                continue
            for name in names:
                # A check started as a script puts its own folder and tests/shared on the path.
                for start in ('', Path(path).parent.as_posix() + '/', 'tests/shared/'):
                    found.update((start + name.replace('.', '/') + '.py', start + name.replace('.', '/') + '/__init__.py'))
    else:
        for name in re.findall(r'''(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]''', file.read_text(encoding='utf-8')):
            found.add(os.path.normpath(Path(path).parent / name).replace('\\', '/'))
    return {name for name in found if name.startswith('tests/') and (root / name).is_file()}


def image_tests(root=ROOT):
    """Every file under tests/ the image job runs, with the test files those import."""
    workflow = (root / IMAGE_WORKFLOW).read_text(encoding='utf-8')
    pending = [name.replace('.', '/') + '.py' for name in re.findall(r'\btests(?:\.\w+)+', workflow)]
    pending += re.findall(r'\btests(?:/[\w.-]+)+\.(?:py|mjs)\b', workflow)
    found = set()
    while pending:
        path = pending.pop()
        if path not in found and (root / path).is_file():
            found.add(path)
            pending.extend(imported(path, root))
    return found


def affects_image(paths, needed_tests=None):
    """The first of the changed `paths` that can reach the image job, or None; `needed_tests` is image_tests()."""
    for path in paths:
        if path.startswith('tests/'):
            if needed_tests is None:
                needed_tests = image_tests()
            if path in needed_tests:
                return path
        elif path not in UNRELATED and path not in UNRELATED_WORKFLOWS and not path.startswith(UNRELATED_FOLDERS):
            return path
    return None


def changed_paths(event, root=ROOT):
    """List changed paths, or return None when a complete image build is required."""
    request = event.get('pull_request')
    if request:
        base, head = request['base']['sha'], request['head']['sha']
        comparison = '...'
    elif event.get('ref', '').startswith('refs/heads/') and 'before' in event and 'after' in event:
        base, head = event['before'], event['after']
        comparison = '..'
    else:
        # Manual builds and release tags must work even when their commit already has an image.
        return None
    for ref in (base, head):
        if not re.fullmatch(r'[0-9a-f]{40}', ref) or ref == '0' * 40:
            return None
    # Compare trees only, including both paths of a move, without requesting file blobs.
    listing = subprocess.check_output(['git', 'diff', '--name-only', '--no-renames', '-z', base + comparison + head, '--'], cwd=root)
    return [path for path in listing.decode('utf-8').split('\0') if path]


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--event', type=Path, required=True, help='GitHub event JSON')
    args = parser.parse_args(argv)
    try:
        paths = changed_paths(json.loads(args.event.read_text(encoding='utf-8')))
        if paths is None:
            reason = 'no comparable change range for this event'
        else:
            path = affects_image(paths)
            reason = path and 'changed image input or check: ' + path
    except (OSError, ValueError, KeyError, TypeError, SyntaxError, subprocess.CalledProcessError) as error:
        reason = f'the comparison failed ({error})'
    print(f'Image checks needed: {reason}.' if reason else f'Image checks skipped: none of the {len(paths)} changed paths reaches the image job.')
    if os.environ.get('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'], 'a', encoding='utf-8') as output:
            output.write('image=' + ('true' if reason else 'false') + '\n')
    return 0


if __name__ == '__main__':
    sys.exit(main())
