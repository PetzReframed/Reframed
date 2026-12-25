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
UNRELATED = ('.github/dependabot.yml', '.gitignore', '.env.example', 'AGENTS.md', 'README.md', 'start.ps1',
             'tools/petz/summarize_room_performance.py', 'tools/shared/browser_test_scope.py',
             'tools/shared/test_migration_inventory.py', 'tools/shared/ci_unittest.py',
             'tools/shared/node-component-skips.mjs', 'tools/shared/required-node-test.mjs')
# Folders whose files cannot reach it either: the documentation and its wiki converter, which .dockerignore leaves out.
UNRELATED_FOLDERS = ('docs/', '.github/wiki/')
UNRELATED_WORKFLOWS = ('.github/workflows/browser-tests.yml', '.github/workflows/desktop-tests.yml',
                       '.github/workflows/game-runtime-private.yml', '.github/workflows/performance.yml',
                       '.github/workflows/reviewed-mod-room.yml', '.github/workflows/wiki.yml',
                       '.github/workflows/windows-tests.yml')


def imported(path, root, changed_tests):
    """Find local test and deployment imports without executing the probe."""
    file = root / path
    found = {parent + '/__init__.py' for parent in map(Path.as_posix, Path(path).parents)
             if parent.split('/')[0] in ('tests', 'deploy')}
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
    elif file.suffix in ('.js', '.mjs', '.cjs'):
        source = file.read_text(encoding='utf-8')
        literal = r"""['"](\.{1,2}/[^'"\r\n]+)['"]"""
        parent = Path(path).parent
        urls = re.findall(r'\b(?:from\s*|import\s*\(?\s*)' + literal, source)
        urls.extend(re.findall(r'\bnew\s+URL\(\s*' + literal + r'\s*,\s*import\.meta\.url\s*\)', source))
        for url in urls:
            found.add(os.path.normpath(parent / re.split(r'[?#]', url, 1)[0]).replace('\\', '/'))
        for name in re.findall(r'\brequire\(\s*' + literal + r'\s*\)', source):
            base = os.path.normpath(parent / name).replace('\\', '/')
            found.add(base)
            if not Path(name).suffix:
                found.update((base + '.js', base + '.json', base + '/index.js', base + '/index.json'))
    return {name for name in found if name.startswith(('tests/', 'deploy/'))
            and (name in changed_tests or (root / name).is_file())}


def image_tests(root=ROOT, changed_tests=frozenset()):
    """Follow the image job's deployment and test entry points to their helpers."""
    workflow = (root / IMAGE_WORKFLOW).read_text(encoding='utf-8')
    pending = [name.replace('.', '/') + '.py' for name in re.findall(r'\b(?:deploy|tests)(?:\.\w+)+', workflow)]
    pending += re.findall(r'\b(?:deploy|tests)(?:/[\w.-]+)+\.(?:py|[cm]?js)\b', workflow)
    # check_rebuilt uses unittest discovery, so there is no import for each comparison module.
    if 'tests/babyz/check_rebuilt.py' in pending:
        pattern = 'tests/babyz/test_installed_*.py'
        pending.extend(path.relative_to(root).as_posix() for path in root.glob(pattern))
        pending.extend(path for path in changed_tests if Path(path).match(pattern))
    found = set()
    while pending:
        path = pending.pop()
        if path in found:
            continue
        if (root / path).is_file():
            found.add(path)
            pending.extend(imported(path, root, changed_tests))
        elif path in changed_tests:
            # A deleted input still belongs to the command or import that names it.
            found.add(path)
    return found


def is_test_path(path):
    return path.startswith('tests/') or bool(re.fullmatch(r'deploy/test_[^/]+\.py', path))


def affects_image(paths, needed_tests=None):
    """Return a changed image input, checking test dependencies only if no other path requires the job."""
    tests = []
    for path in paths:
        if is_test_path(path):
            tests.append(path)
        elif path not in UNRELATED and path not in UNRELATED_WORKFLOWS and not path.startswith(UNRELATED_FOLDERS):
            return path
    if not tests:
        return None
    if needed_tests is None:
        needed_tests = image_tests(changed_tests=set(tests))
    return next((path for path in tests if path in needed_tests), None)


def latest_published_commit(root=ROOT):
    """Return (published_sha, head_sha) for the newest desktop-<sha> ancestor of HEAD, or None."""
    head = subprocess.check_output(['git', 'rev-parse', '--verify', 'HEAD^{commit}'], cwd=root).decode('utf-8').strip()
    if not re.fullmatch(r'[0-9a-f]{40}', head):
        return None
    listing = subprocess.check_output(
        ['git', 'for-each-ref', '--merged', head,
         '--format=%(refname:short)%00%(*objectname)%00%(objectname)', 'refs/tags/desktop-*'],
        cwd=root,
    ).decode('utf-8')
    published = set()
    for line in listing.splitlines():
        name, peeled, target = line.split('\0', 2)
        sha = peeled or target
        if name == 'desktop-' + sha and re.fullmatch(r'[0-9a-f]{40}', sha):
            published.add(sha)
    if not published:
        return None
    if head in published:
        return head, head
    history = subprocess.check_output(['git', 'rev-list', '--topo-order', head], cwd=root).decode('utf-8').splitlines()
    base = next((sha for sha in history if sha in published), None)
    return (base, head) if base else None


def changed_paths(event, root=ROOT):
    """List changed paths, or return None when a complete image build is required."""
    request = event.get('pull_request')
    if request:
        base, head = request['base']['sha'], request['head']['sha']
        comparison = '...'
    elif event.get('ref', '').startswith('refs/heads/') and 'before' in event and 'after' in event:
        base, head = event['before'], event['after']
        comparison = '..'
    elif 'schedule' in event:
        commits = latest_published_commit(root)
        if commits is None:
            return None
        base, head = commits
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
    parser.add_argument('--checkout-only', action='store_true',
                        help='Decide whether to fetch the engine using changed path names alone')
    args = parser.parse_args(argv)
    docs_only = False
    try:
        event = json.loads(args.event.read_text(encoding='utf-8'))
        paths = changed_paths(event)
        docs_only = bool(paths) and all(
            name in ('README.md', '.github/wiki/build_wiki.py', '.github/wiki/test_build_wiki.py')
            or (name.startswith('docs/') and name.endswith('.md'))
            for name in paths
        )
        if args.checkout_only:
            if 'schedule' in event:
                skip = paths is not None and not any(is_test_path(name) for name in paths) and affects_image(paths) is None
            else:
                skip = docs_only
            print('true' if skip else 'false')
            return 0
        if paths is None:
            reason = 'no comparable change range for this event'
        else:
            path = affects_image(paths)
            reason = path and 'changed image input or check: ' + path
    except (OSError, ValueError, KeyError, TypeError, SyntaxError, subprocess.CalledProcessError) as error:
        if args.checkout_only:
            print(f'Using full source checkout: {error}', file=sys.stderr)
            print('false')
            return 0
        reason = f'the comparison failed ({error})'
    print(f'Image checks needed: {reason}.' if reason else f'Image checks skipped: none of the {len(paths)} changed paths reaches the image job.')
    if docs_only:
        print('Documentation-only change: game source checks skipped.')
    if os.environ.get('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'], 'a', encoding='utf-8') as output:
            output.write('image=' + ('true' if reason else 'false') + '\n')
            if docs_only:
                output.write('docs_only=true\n')
    return 0


if __name__ == '__main__':
    sys.exit(main())
