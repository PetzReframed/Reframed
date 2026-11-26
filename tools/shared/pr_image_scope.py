"""Say whether a pull request can change the production image or the checks made on it. Never writes project files.

The image job of game-build.yml runs for a pull request only when this says so (the repository's runner minutes are
counted). Every changed path counts unless it is known not to reach the image job: a test file that job neither runs
nor imports, a root document, the documentation, another workflow. With no pull request, or when the comparison cannot
be made, the answer is yes.
"""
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
                       '.github/workflows/oddballz-playpen.yml', '.github/workflows/reviewed-mod-room.yml',
                       '.github/workflows/wiki.yml')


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


def affects_image(paths, needed_tests):
    """The first of the changed `paths` that can reach the image job, or None; `needed_tests` is image_tests()."""
    for path in paths:
        if path.startswith('tests/'):
            if path in needed_tests:
                return path
        elif path not in UNRELATED and path not in UNRELATED_WORKFLOWS and not path.startswith(UNRELATED_FOLDERS):
            return path
    return None


def changed_paths(event, root=ROOT):
    """The paths a pull request changes since it left its base branch, or None when the event is not a pull request."""
    request = event.get('pull_request')
    if not request:
        return None
    base, head = request['base']['sha'], request['head']['sha']
    for ref in (base, head):
        if not re.fullmatch(r'[0-9a-f]{40}', ref):
            raise ValueError('The pull request names no full commit SHA.')
    # Trees only: no rename detection, so a partial clone fetches no file contents (as tools/shared/check_changelog.py).
    listing = subprocess.check_output(['git', 'diff', '--name-only', '--no-renames', '-z', base + '...' + head, '--'], cwd=root)
    return [path for path in listing.decode('utf-8').split('\0') if path]


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--event', type=Path, required=True, help='GitHub event JSON')
    args = parser.parse_args(argv)
    try:
        paths = changed_paths(json.loads(args.event.read_text(encoding='utf-8')))
        if paths:
            path = affects_image(paths, image_tests())
            reason = path and 'the pull request changes ' + path
        else:
            reason = 'not a pull request' if paths is None else 'no changed path was listed'
    except (OSError, ValueError, KeyError, TypeError, SyntaxError, subprocess.CalledProcessError) as error:
        reason = f'the comparison failed ({error})'
    print(f'Image checks needed: {reason}.' if reason else f'Image checks skipped: none of the {len(paths)} changed paths reaches the image job.')
    if os.environ.get('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'], 'a', encoding='utf-8') as output:
            output.write('image=' + ('true' if reason else 'false') + '\n')
    return 0


if __name__ == '__main__':
    sys.exit(main())
