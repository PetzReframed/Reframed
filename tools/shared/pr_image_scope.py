"""Decide which source, container, and release checks changed paths require."""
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
# Changed files that cannot reach the container image or desktop release jobs.
UNRELATED = (
    '.github/dependabot.yml', '.gitignore', '.env.example', 'AGENTS.md',
    'CONTRIBUTING.md', 'README.md', 'start.ps1',
    'tools/petz/compact_family_window.py', 'tools/petz/convert_backyard_ant_model.mjs',
    'tools/petz/export_restored_room_art.py', 'tools/petz/export_restored_room_sounds.mjs',
    'tools/petz/export_sprite_inventory.py', 'tools/petz/export_workbooks.py',
    'tools/petz/fetch_voice_engine.py', 'tools/petz/generate_voice_fixtures.mjs',
    'tools/petz/item-evidence.mjs', 'tools/petz/make_site_icons.py',
    'tools/petz/pack_widescreen_art.py', 'tools/petz/preview_backyard_ant_model.mjs',
    'tools/petz/room_floor_seams.py', 'tools/petz/summarize_room_performance.py',
    'tools/petz/validate_mod_package.mjs', 'tools/petz/world_services.py',
    'tools/petz/world_services_baseline.json',
    'tools/oddballz/make_site_icons.py',
    'tools/babyz/benchmark_live_baby.mjs', 'tools/babyz/make_site_icons.py',
    'tools/shared/browser_test_scope.py', 'tools/shared/build_game_artifact.py',
    'tools/shared/build_release.py', 'tools/shared/check_changelog.py',
    'tools/shared/ci_unittest.py', 'tools/shared/desktop_test_scope.py',
    'tools/shared/node-component-skips.mjs', 'tools/shared/pr_image_scope.py',
    'tools/shared/require_private_image.py', 'tools/shared/required-node-test.mjs',
    'tools/shared/test_migration_inventory.py', 'tools/shared/vendor-fflate.cjs',
)
# Folders whose files cannot reach the image or release jobs: docs, wiki and issue templates.
UNRELATED_FOLDERS = ('docs/', '.github/wiki/', '.github/ISSUE_TEMPLATE/')
UNRELATED_WORKFLOWS = (
    '.github/workflows/browser-tests.yml', '.github/workflows/desktop-tests.yml',
    '.github/workflows/performance.yml', '.github/workflows/publish.yml',
    '.github/workflows/reviewed-mod-room.yml', '.github/workflows/wiki.yml',
    '.github/workflows/windows-tests.yml',
)
# Files that affect scheduled desktop/Discord publication but never enter the PR Docker container.
RELEASE_ONLY_FOLDERS = ('desktop/', 'resources/petz/voice/')
RELEASE_ONLY = (
    '.github/workflows/desktop-release.yml',
    'tools/shared/build_desktop_editor.mjs',
    'tools/shared/build_online_desktop.ps1',
    'tools/shared/check_desktop_installer.py',
    'tools/shared/check_windows_forwarded_saver.py',
    'tools/shared/check_windows_overlay.py',
    'tools/shared/check_windows_saver_activation.py',
    'tools/shared/desktop_updates.py',
    'tools/shared/prepare_desktop.py',
    'tools/shared/prune_cargo_cache.py',
    'tools/shared/publish_changelog_discord.py',
    'tools/shared/publish_desktop_release.py',
    'tools/shared/retry_hdiutil.py',
    'tools/babyz/desktop_payload.py',
    'tools/babyz/make_desktop_icons.py',
    'tools/oddballz/desktop_payload.py',
    'tools/oddballz/make_desktop_icons.py',
    'tools/petz/desktop_voice.py',
    'tools/petz/export_desktop_saver_pictures.py',
)
# Non-engine metadata files that need no source unit checks on a PR.
NON_SOURCE_FILES = (
    'README.md', 'CONTRIBUTING.md', 'AGENTS.md', '.gitignore',
    '.env.example', '.github/dependabot.yml', 'start.ps1',
)
# Petz server/tool modules imported by Oddballz or Babyz pipelines.
PETZ_SHARED_WITH_ODDBALLZ = frozenset({
    'server/petz/assets.py', 'server/petz/runtime_assets.py',
    'tools/petz/bundle_jxl.py', 'tools/petz/bundle_jxl.mjs',
    'tools/petz/bundle_formats.mjs', 'tools/petz/picture_jxl.mjs',
    'tools/petz/make_site_icons.py',
})
PETZ_SHARED_WITH_BABYZ = frozenset({
    'server/petz/assets.py', 'server/petz/scp.py', 'server/petz/textures.py',
    'server/petz/ui_assets.py', 'server/petz/legacy_filmstrip.py',
    'server/petz/audio.py', 'server/petz/cursor.py',
    'tools/petz/sound_flac.mjs', 'tools/petz/desktop_voice.py',
})
PETZ_SHARED_WITH_DEPLOY = frozenset({
    'server/petz/import_assets.py', 'server/petz/mods.py', 'server/petz/name_filter.py',
    'server/petz/rehoming.py', 'server/petz/runtime_assets.py',
    'server/petz/voice_engine.py', 'server/petz/voice_engine_files.py',
})
PETZ_CONTENT_FILES = frozenset({
    'web/content/about.md', 'web/content/help-menu.json',
    'web/content/intro-page-1.md', 'web/content/intro-page-2.md',
    'web/content/intro-page-3.md', 'web/content/licence.md',
})
PETZ_CONTENT_FOLDERS = ('web/content/help/', 'web/content/images/', 'web/content/pet-names/')
SHARED_ONLY_TOOLS = frozenset({
    'tools/shared/browser_test_scope.py', 'tools/shared/build_desktop_editor.mjs',
    'tools/shared/build_online_desktop.ps1',
    'tools/shared/check_changelog.py', 'tools/shared/check_desktop_installer.py',
    'tools/shared/check_windows_forwarded_saver.py', 'tools/shared/check_windows_overlay.py',
    'tools/shared/check_windows_saver_activation.py', 'tools/shared/ci_cleanup_temp.py',
    'tools/shared/ci_unittest.py', 'tools/shared/desktop_test_scope.py',
    'tools/shared/desktop_updates.py', 'tools/shared/node-component-skips.mjs',
    'tools/shared/pr_image_scope.py', 'tools/shared/prune_cargo_cache.py',
    'tools/shared/publish_changelog_discord.py',
    'tools/shared/publish_desktop_release.py', 'tools/shared/require_private_image.py',
    'tools/shared/required-node-test.mjs', 'tools/shared/retry_hdiutil.py',
    'tools/shared/test_migration_inventory.py',
})
TEST_MANIFESTS = frozenset({
    'tests/shared/component-suites.txt', 'tests/shared/required-component-suites.txt',
    'tests/shared/python-suites.txt', 'tests/petz/python-suites.txt',
    'tests/petz/python-asset-suites.txt', 'tests/petz/asset-suites.txt',
    'tests/oddballz/python-suites.txt', 'tests/oddballz/python-asset-suites.txt',
    'tests/oddballz/asset-suites.txt', 'tests/babyz/python-suites.txt',
})
ALL_SOURCE_KEYS = ('shared', 'petz', 'oddballz', 'babyz', 'wasm', 'fflate', 'release', 'package')
ALL_IMAGE_KEYS = ('petz', 'oddballz', 'babyz', 'pet_picture')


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


def is_wiki_trigger(path):
    return path.startswith(('docs/', '.github/wiki/')) or path == '.github/workflows/wiki.yml'


def is_source_checked_out_desktop(path):
    return (bool(re.fullmatch(r'desktop/[^/]+\.conf\.json', path))
            or path.startswith('desktop/icons/')
            or path in ('desktop/src/smoke.js', 'desktop/src/prepare-update.js'))


def is_non_source_path(path):
    return (path in NON_SOURCE_FILES
            or path.startswith(UNRELATED_FOLDERS)
            or path.startswith('resources/')
            or (path.startswith('desktop/') and not is_source_checked_out_desktop(path)))


def needs_source_checks(paths):
    """Return False when a PR changes only paths outside the source job's checkout."""
    return not (bool(paths) and all(is_non_source_path(path) for path in paths))


def affects_image(paths, needed_tests=None, *, include_release_only=False):
    """Return a changed image input, checking test dependencies only if no other path requires the job."""
    tests = []
    for path in paths:
        if is_test_path(path):
            tests.append(path)
        elif path in UNRELATED or path in UNRELATED_WORKFLOWS or path.startswith(UNRELATED_FOLDERS):
            continue
        elif not include_release_only and (path in RELEASE_ONLY or path.startswith(RELEASE_ONLY_FOLDERS)):
            continue
        else:
            return path
    if not tests:
        return None
    if needed_tests is None:
        needed_tests = image_tests(changed_tests=set(tests))
    return next((path for path in tests if path in needed_tests), None)


def source_sections(paths, *, has_test_inventory_change=False):
    """Select which source job sections are needed for the changed paths."""
    full = dict.fromkeys(ALL_SOURCE_KEYS, True)
    if paths is None or not paths:
        return full
    selected = dict.fromkeys(ALL_SOURCE_KEYS, False)
    shared_manifest_changed = False
    for path in paths:
        if is_non_source_path(path):
            continue
        if path.startswith('wasm/') or path in (
            'web/petz/native-wasm-kernels.wasm', 'web/petz/native-wasm-kernels-scalar.wasm',
            'tools/petz/verify-native-wasm.cjs',
        ):
            selected['wasm'] = selected['petz'] = selected['release'] = selected['package'] = True
        elif path in ('web/vendor/fflate.js', 'web/vendor/fflate.LICENSE', 'tools/shared/vendor-fflate.cjs'):
            selected.update(fflate=True, shared=True, petz=True, oddballz=True, babyz=True, release=True, package=True)
        elif path in ('package.json', 'package-lock.json', '.gitattributes', '.github/workflows/game-build.yml'):
            return full
        elif path.startswith('.github/workflows/'):
            selected['shared'] = True
        elif path in ('Dockerfile', '.dockerignore', 'compose.yaml', 'compose.online.yaml', 'LICENSE'):
            selected['shared'] = selected['package'] = True
            if path == 'Dockerfile':
                selected['release'] = True
        elif path == 'desktop/src/prepare-update.js':
            selected['shared'] = selected['babyz'] = True
        elif path == 'desktop/src/smoke.js' or re.fullmatch(r'desktop/[^/]+\.conf\.json', path):
            selected['shared'] = True
        elif path.startswith('desktop/icons/'):
            selected['shared'] = True
            if path.startswith('desktop/icons/babyz.'):
                selected['babyz'] = True
            elif path.startswith('desktop/icons/oddballz.'):
                selected['oddballz'] = True
            else:
                selected['petz'] = True
        elif path.startswith(('web/petz/', 'web/online/')):
            selected['petz'] = selected['release'] = selected['package'] = True
        elif path.startswith('web/oddballz/content/changelog/'):
            selected['shared'] = selected['oddballz'] = selected['package'] = True
        elif path.startswith('web/oddballz/'):
            selected['oddballz'] = selected['release'] = selected['package'] = True
        elif path.startswith('web/babyz/'):
            selected['babyz'] = selected['release'] = selected['package'] = True
        elif path.startswith('web/games/'):
            selected['shared'] = selected['release'] = selected['package'] = True
        elif path.startswith('web/icons/'):
            selected['shared'] = selected['petz'] = selected['release'] = selected['package'] = True
        elif path.startswith('web/content/changelog/'):
            selected['shared'] = selected['petz'] = selected['package'] = True
        elif path == 'web/content/ui-en.json':
            selected.update(shared=True, petz=True, oddballz=True, babyz=True, release=True, package=True)
        elif path == 'web/content/voice-aliases.json':
            selected['petz'] = selected['babyz'] = selected['release'] = selected['package'] = True
        elif path in PETZ_CONTENT_FILES or path.startswith(PETZ_CONTENT_FOLDERS):
            selected['petz'] = selected['release'] = selected['package'] = True
        elif path == 'web/shared/browser-babyz-desktop.js':
            selected['babyz'] = selected['release'] = selected['package'] = True
        elif path.startswith(('web/shared/', 'web/vendor/')) or path == 'web/package.json':
            selected.update(shared=True, petz=True, oddballz=True, babyz=True, release=True, package=True)
        elif path == 'server/shared/babyz_house.py':
            selected['babyz'] = selected['package'] = True
        elif path == 'server/shared/changelog.py':
            selected['shared'] = selected['petz'] = selected['oddballz'] = selected['package'] = True
        elif path == 'server/shared/game_chooser.py':
            selected['shared'] = selected['package'] = True
        elif path.startswith('server/shared/') or path == 'server/__init__.py':
            selected.update(shared=True, petz=True, oddballz=True, babyz=True, package=True)
        elif path.startswith('server/oddballz/'):
            selected['oddballz'] = selected['package'] = True
        elif path.startswith('server/online/'):
            selected['petz'] = selected['package'] = True
        elif path.startswith('server/petz/'):
            selected['petz'] = selected['package'] = True
            if path in PETZ_SHARED_WITH_ODDBALLZ:
                selected['oddballz'] = True
            if path in PETZ_SHARED_WITH_BABYZ:
                selected['babyz'] = True
            if path in PETZ_SHARED_WITH_DEPLOY:
                selected['shared'] = True
        elif re.fullmatch(r'deploy/test_[^/]+\.py', path):
            selected['shared'] = True
        elif path == 'deploy/check_oddballz_image.py':
            selected['shared'] = selected['oddballz'] = True
        elif path.startswith('deploy/'):
            selected.update(shared=True, petz=True, oddballz=True, babyz=True, package=True)
        elif path.startswith('tools/petz/assets/'):
            selected['shared'] = selected['petz'] = selected['oddballz'] = selected['babyz'] = True
        elif path.startswith('tools/petz/'):
            selected['petz'] = True
            if path in PETZ_SHARED_WITH_ODDBALLZ:
                selected['oddballz'] = True
            if path in PETZ_SHARED_WITH_BABYZ:
                selected['babyz'] = True
            if path.startswith(('tools/petz/online/', 'tools/petz/pet_picture/')):
                selected['package'] = True
            if path == 'tools/petz/validate_mod_package.mjs':
                selected['shared'] = selected['package'] = True
        elif path == 'tools/oddballz/desktop_payload.py':
            selected['shared'] = selected['oddballz'] = True
        elif path.startswith('tools/oddballz/'):
            selected['oddballz'] = True
        elif path == 'tools/babyz/desktop_payload.py':
            selected['shared'] = selected['babyz'] = True
        elif path.startswith('tools/babyz/'):
            selected['babyz'] = True
        elif path in ('tools/shared/build_release.py', 'tools/shared/build_web_release.mjs'):
            selected['shared'] = selected['release'] = selected['package'] = True
        elif path == 'tools/shared/build_game_artifact.py':
            selected['shared'] = selected['package'] = True
        elif path == 'tools/shared/prepare_desktop.py':
            selected['shared'] = selected['petz'] = selected['oddballz'] = selected['babyz'] = True
        elif path in ('tools/shared/prepare_http_compression.py', 'tools/shared/http_brotli.mjs'):
            selected.update(shared=True, petz=True, oddballz=True, babyz=True, package=True)
        elif path in SHARED_ONLY_TOOLS:
            selected['shared'] = True
        elif path in TEST_MANIFESTS:
            selected['shared'] = True
            if path.startswith('tests/petz/'):
                selected['petz'] = True
            elif path.startswith('tests/oddballz/'):
                selected['oddballz'] = True
            elif path.startswith('tests/babyz/'):
                selected['babyz'] = True
            else:
                shared_manifest_changed = True
        elif path == 'tests/petz/authored_fixtures.py':
            selected['shared'] = selected['petz'] = selected['oddballz'] = selected['babyz'] = True
        elif path == 'tests/oddballz/authored-fixtures-ci.sh':
            selected['shared'] = selected['oddballz'] = True
        elif path.startswith(('tests/petz/', 'tests/online/')):
            selected['petz'] = True
            if has_test_inventory_change:
                selected['shared'] = True
        elif path.startswith('tests/oddballz/'):
            selected['oddballz'] = True
            if has_test_inventory_change:
                selected['shared'] = True
        elif path.startswith('tests/babyz/'):
            selected['babyz'] = True
            if has_test_inventory_change:
                selected['shared'] = True
        elif re.fullmatch(r'tests/shared/(?:test_[^/]+\.py|[^/]+\.test\.m?js)', path):
            selected['shared'] = True
        elif path.startswith('tests/shared/') or path == 'tests/__init__.py':
            selected['shared'] = selected['petz'] = selected['oddballz'] = selected['babyz'] = True
        else:
            return full
    if shared_manifest_changed and not (selected['petz'] or selected['oddballz'] or selected['babyz']):
        selected['petz'] = selected['oddballz'] = selected['babyz'] = True
    return selected


def image_sections(paths, needed_tests=None):
    """Select which container game checks are needed for PR image validation."""
    full = dict.fromkeys(ALL_IMAGE_KEYS, True)
    if paths is None:
        return full
    selected = dict.fromkeys(ALL_IMAGE_KEYS, False)
    for path in paths:
        if path in UNRELATED or path in UNRELATED_WORKFLOWS or path.startswith(UNRELATED_FOLDERS):
            continue
        if path in RELEASE_ONLY or path.startswith(RELEASE_ONLY_FOLDERS):
            continue
        if is_test_path(path):
            if needed_tests is not None and path not in needed_tests:
                continue
            if path == 'tests/petz/build-test-pets.mjs':
                selected['pet_picture'] = True
            elif path == 'tests/shared/test_help_resources.py':
                selected['petz'] = selected['oddballz'] = True
            elif path.startswith(('tests/petz/', 'tests/online/')):
                selected['petz'] = True
            elif path.startswith('tests/oddballz/'):
                selected['oddballz'] = True
            elif path.startswith('tests/babyz/'):
                selected['babyz'] = True
            else:
                return full
            continue
        if path.startswith('tools/petz/pet_picture/'):
            selected['pet_picture'] = True
        elif path.startswith(('web/petz/', 'resources/petz/')):
            selected['petz'] = selected['pet_picture'] = True
        elif (path.startswith(('web/content/changelog/', *PETZ_CONTENT_FOLDERS,
                               'web/online/', 'server/online/',
                               'resources/restored-rooms/', 'resources/shared/backyard-ants/',
                               'resources/shared/widescreen/', 'wasm/'))
              or path in PETZ_CONTENT_FILES
              or path in ('tools/petz/verify-native-wasm.cjs', 'compose.online.yaml')):
            selected['petz'] = True
        elif path == 'web/content/voice-aliases.json':
            selected['petz'] = selected['babyz'] = True
        elif path == 'server/petz/rehoming.py':
            selected['petz'] = selected['pet_picture'] = True
        elif path.startswith('server/online/'):
            selected['petz'] = selected['package'] = True
        elif path.startswith('server/petz/'):
            selected['petz'] = True
            if path in PETZ_SHARED_WITH_ODDBALLZ:
                selected['oddballz'] = True
            if path in PETZ_SHARED_WITH_BABYZ:
                selected['babyz'] = True
        elif path.startswith('tools/petz/assets/'):
            selected['petz'] = selected['oddballz'] = selected['babyz'] = True
        elif path.startswith('tools/petz/'):
            selected['petz'] = True
            if path in PETZ_SHARED_WITH_ODDBALLZ:
                selected['oddballz'] = True
            if path in PETZ_SHARED_WITH_BABYZ:
                selected['babyz'] = True
        elif path.startswith(('web/oddballz/', 'server/oddballz/', 'tools/oddballz/', 'resources/oddballz/')) or path == 'deploy/check_oddballz_image.py':
            selected['oddballz'] = True
        elif path.startswith(('web/babyz/', 'tools/babyz/', 'resources/babyz/')) or path in (
            'server/shared/babyz_house.py', 'web/shared/browser-babyz-desktop.js',
        ):
            selected['babyz'] = True
        elif path.startswith('resources/shared/photo/'):
            selected['petz'] = selected['oddballz'] = True
        else:
            return full
    return selected if any(selected.values()) else full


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


def _diff_range(event, root=ROOT):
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
    return base + comparison + head


def changed_statuses(event, root=ROOT):
    """List (status, path) entries, or return None when a complete build is required."""
    diff_range = _diff_range(event, root=root)
    if diff_range is None:
        return None
    # Compare trees only, including both paths of a move, without requesting file blobs.
    listing = subprocess.check_output(
        ['git', 'diff', '--name-status', '--no-renames', '-z', diff_range, '--'],
        cwd=root,
    )
    if not listing:
        return []
    fields = listing.decode('utf-8').split('\0')
    if fields and fields[-1] == '':
        fields.pop()
    return list(zip(fields[::2], fields[1::2], strict=True))


def changed_paths(event, root=ROOT):
    """List changed paths, or return None when a complete image build is required."""
    statuses = changed_statuses(event, root=root)
    return None if statuses is None else [path for _, path in statuses]


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--event', type=Path, required=True, help='GitHub event JSON')
    parser.add_argument('--checkout-only', action='store_true',
                        help='Decide whether to fetch the engine using changed path names alone')
    args = parser.parse_args(argv)
    source_checks = True
    docs_only = False
    wiki_links = False
    src_scope = dict.fromkeys(ALL_SOURCE_KEYS, True)
    img_scope = dict.fromkeys(ALL_IMAGE_KEYS, True)
    try:
        event = json.loads(args.event.read_text(encoding='utf-8'))
        is_pr = 'pull_request' in event
        is_schedule = 'schedule' in event
        statuses = changed_statuses(event)
        paths = None if statuses is None else [path for _, path in statuses]
        docs_only = bool(paths) and all(
            name in ('README.md', '.github/wiki/build_wiki.py', '.github/wiki/test_build_wiki.py')
            or (name.startswith('docs/') and name.endswith('.md'))
            for name in paths
        )
        source_checks = needs_source_checks(paths) if is_pr else not docs_only
        if args.checkout_only:
            if is_schedule:
                skip = (paths is not None
                        and not any(is_test_path(name) for name in paths)
                        and affects_image(paths, include_release_only=True) is None)
            else:
                skip = not source_checks
            print('true' if skip else 'false')
            return 0
        if paths is None:
            reason = 'no comparable change range for this event'
        else:
            test_list = [path for path in paths if is_test_path(path)]
            needed = image_tests(changed_tests=set(test_list)) if test_list else set()
            path = affects_image(paths, needed, include_release_only=is_schedule)
            reason = path and 'changed image input or check: ' + path
            if is_pr:
                has_test_inventory_change = any(
                    status in ('A', 'D') and p.startswith('tests/') for status, p in statuses
                )
                if source_checks:
                    src_scope = source_sections(paths, has_test_inventory_change=has_test_inventory_change)
                else:
                    src_scope = dict.fromkeys(ALL_SOURCE_KEYS, False)
                if reason:
                    img_scope = image_sections(paths, needed)
                if paths and not any(is_wiki_trigger(p) for p in paths):
                    wiki_links = any(status == 'D' for status, _ in statuses)
    except (OSError, ValueError, KeyError, TypeError, SyntaxError, subprocess.CalledProcessError) as error:
        if args.checkout_only:
            print(f'Using full source checkout: {error}', file=sys.stderr)
            print('false')
            return 0
        reason = f'the comparison failed ({error})'
        source_checks = True
        docs_only = False
        wiki_links = False
        src_scope = dict.fromkeys(ALL_SOURCE_KEYS, True)
        img_scope = dict.fromkeys(ALL_IMAGE_KEYS, True)

    print(f'Image checks needed: {reason}.' if reason else f'Image checks skipped: none of the {len(paths)} changed paths reaches the image job.')
    if not source_checks:
        print('No engine source checks needed for these changed paths.')
    else:
        enabled = [key for key in ALL_SOURCE_KEYS if src_scope[key]]
        print('Source sections: ' + ', '.join(enabled) + '.')
    if reason:
        enabled_img = [key for key in ALL_IMAGE_KEYS if img_scope[key]]
        print('Image sections: ' + ', '.join(enabled_img) + '.')
    if wiki_links:
        print('Deleted or renamed files detected without documentation changes: validating documentation links.')
    if os.environ.get('GITHUB_OUTPUT'):
        areas = [area for area in ('shared', 'petz', 'oddballz', 'babyz') if src_scope[area]]
        if src_scope['petz']:
            areas.append('online')
        test_areas = '' if len(areas) == 5 else ','.join(areas)
        with open(os.environ['GITHUB_OUTPUT'], 'a', encoding='utf-8') as output:
            output.write('image=' + ('true' if reason else 'false') + '\n')
            output.write('source_checks=' + ('true' if source_checks else 'false') + '\n')
            if docs_only:
                output.write('docs_only=true\n')
            output.write('wiki_links=' + ('true' if wiki_links else 'false') + '\n')
            for key in ALL_SOURCE_KEYS:
                output.write(f'run_{key}=' + ('true' if src_scope[key] else 'false') + '\n')
            output.write(f'test_areas={test_areas}\n')
            for key in ALL_IMAGE_KEYS:
                output.write(f'image_{key}=' + ('true' if img_scope[key] else 'false') + '\n')
    return 0


if __name__ == '__main__':
    sys.exit(main())
