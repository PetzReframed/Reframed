"""Select browser test jobs and fixture slices from the PR diff."""
from __future__ import annotations

import json
from pathlib import Path, PurePosixPath
import re
import subprocess
import sys

from tools.shared import ci_unittest, pr_image_scope

ROOT = Path(__file__).resolve().parents[2]
BROWSER_WORKFLOW = '.github/workflows/browser-tests.yml'
SCOPE_KEYS = ('fixtures', 'fixtures_petz', 'fixtures_shared', 'fixtures_babyz', 'fixtures_oddballz', 'petz', 'oddballz')

DESKTOP_EDITOR_FILES = re.compile(r'^desktop/src/(?:asset-editor|editor-[^/]+)\.js$')
NON_BROWSER_TOOLS = frozenset({
    'tools/shared/build_game_artifact.py', 'tools/shared/build_release.py',
    'tools/shared/build_web_release.mjs', 'tools/shared/check_changelog.py',
    'tools/shared/check_desktop_installer.py', 'tools/shared/check_windows_forwarded_saver.py',
    'tools/shared/check_windows_overlay.py', 'tools/shared/check_windows_saver_activation.py',
    'tools/shared/ci_cleanup_temp.py', 'tools/shared/desktop_test_scope.py',
    'tools/shared/desktop_updates.py', 'tools/shared/node-component-skips.mjs',
    'tools/shared/prepare_desktop.py', 'tools/shared/publish_changelog_discord.py',
    'tools/shared/publish_desktop_release.py', 'tools/shared/require_private_image.py',
    'tools/shared/retry_hdiutil.py', 'tools/shared/test_migration_inventory.py',
    'tools/shared/vendor-fflate.cjs',
    'tools/petz/compact_family_window.py', 'tools/petz/convert_backyard_ant_model.mjs',
    'tools/petz/desktop_voice.py', 'tools/petz/export_desktop_saver_pictures.py',
    'tools/petz/export_restored_room_art.py', 'tools/petz/export_restored_room_sounds.mjs',
    'tools/petz/export_sprite_inventory.py', 'tools/petz/export_workbooks.py',
    'tools/petz/fetch_voice_engine.py', 'tools/petz/generate_voice_fixtures.mjs',
    'tools/petz/image_maker_desktop_payload.py', 'tools/petz/item-evidence.mjs',
    'tools/petz/make_image_maker_desktop_icons.py', 'tools/petz/make_site_icons.py',
    'tools/petz/pack_widescreen_art.py', 'tools/petz/preview_backyard_ant_model.mjs',
    'tools/petz/room_floor_seams.py', 'tools/petz/summarize_room_performance.py',
    'tools/petz/validate_mod_package.mjs', 'tools/petz/world_services.py',
    'tools/petz/world_services_baseline.json',
    'tools/oddballz/desktop_payload.py', 'tools/oddballz/make_desktop_icons.py',
    'tools/oddballz/make_site_icons.py',
    'tools/babyz/benchmark_live_baby.mjs', 'tools/babyz/desktop_payload.py',
    'tools/babyz/make_desktop_icons.py', 'tools/babyz/make_site_icons.py',
})
SHARED_CHOOSER_WEB_FILES = frozenset({
    'web/petz/browser-game-reset.js', 'web/petz/browser-option-checkpoint.js',
    'web/petz/native-application-page.js', 'web/content/help-menu.json',
    'web/oddballz/storage.js', 'web/oddballz/content/status.json',
})


def _follow_test_files(entries, root, changed_tests):
    pending = list(entries)
    found = set()
    while pending:
        name = pending.pop()
        if name in found:
            continue
        file = root / name
        if file.is_file():
            found.add(name)
            if file.suffix not in ('.py', '.js', '.mjs', '.cjs'):
                continue
            pending.extend(pr_image_scope.imported(name, root, changed_tests))
            source = file.read_text(encoding='utf-8')
            pending.extend(re.findall(r"""['"]/?(tests/\w+/[\w./-]+\.(?:m?js|json|html))['"]""", source))
            for sibling in re.findall(r"""\.with_name\(['"]([^'"]+)['"]\)""", source):
                pending.append(PurePosixPath(name).with_name(sibling).as_posix())
        elif name in changed_tests:
            found.add(name)
    return found


def _manifest_entries(manifest_path, root, *, python=False):
    file = root / manifest_path
    if not file.is_file():
        return []
    entries = [manifest_path]
    if python:
        for selector in ci_unittest.load_manifest(file):
            parts = selector.split('.')
            path = ('/'.join(parts[:2]) if parts[0] == 'deploy' else '/'.join(parts[:3])) + '.py'
            entries.append(path)
    else:
        for line in file.read_text(encoding='utf-8').splitlines():
            item = line.strip()
            if item and not item.startswith('#'):
                entries.append(item)
    return entries


def browser_test_files(root=ROOT, changed_tests=frozenset()):
    """Map each browser-tests.yml section to the test and helper files it exercises."""
    workflow = (root / BROWSER_WORKFLOW).read_text(encoding='utf-8')
    fixtures_job = workflow.split('\n  fixtures:\n', 1)[1].split('\n  petz:\n', 1)[0]
    petz_job = workflow.split('\n  petz:\n', 1)[1].split('\n  oddballz:\n', 1)[0]
    oddballz_job = workflow.split('\n  oddballz:\n', 1)[1].split('\n  babyz-rebuilt-house:\n', 1)[0]

    fixture_modules = [name.replace('.', '/') + '.py'
                       for name in re.findall(r'python -m (?:unittest )?(tests\.\w+\.\w+)', fixtures_job)]
    groups = {
        'fixtures_petz': [p for p in fixture_modules if p.startswith('tests/petz/')] + ['tests/petz/mod-fixture-build.mjs'],
        'fixtures_shared': [p for p in fixture_modules if p.startswith('tests/shared/')],
        'fixtures_babyz': [p for p in fixture_modules if p.startswith('tests/babyz/')] + ['tests/babyz/fixtures/nursery.html'],
        'fixtures_oddballz': [p for p in fixture_modules if p.startswith('tests/oddballz/')] + ['tests/oddballz/write-authored-playpen-bundle.mjs'],
        'petz': (
            [name.replace('.', '/') + '.py' for name in re.findall(r'python (?:-u )?-m (?:unittest )?(tests\.\w+\.\w+)', petz_job)]
            + re.findall(r'\btests/petz/[\w.-]+\.(?:m?js|py)\b', petz_job)
            + _manifest_entries('tests/petz/asset-suites.txt', root)
            + _manifest_entries('tests/petz/python-asset-suites.txt', root, python=True)
        ),
        'oddballz': (
            [name.replace('.', '/') + '.py' for name in re.findall(r'python (?:-u )?-m (?:unittest )?(tests\.\w+\.\w+)', oddballz_job)]
            + re.findall(r'\btests/oddballz/[\w.-]+\.(?:m?js|py)\b', oddballz_job)
            + _manifest_entries('tests/oddballz/asset-suites.txt', root)
            + _manifest_entries('tests/oddballz/python-asset-suites.txt', root, python=True)
        ),
    }
    return {group: _follow_test_files(entries, root, changed_tests) for group, entries in groups.items()}


def browser_scope(paths, *, root=ROOT):
    """Select browser test sections from changed PR paths; fail closed when unknown."""
    full = dict.fromkeys(SCOPE_KEYS, True)
    if not paths:
        return full
    selected = dict.fromkeys(SCOPE_KEYS, False)
    test_paths = [p for p in paths if p.startswith('tests/') or bool(re.fullmatch(r'deploy/test_[^/]+\.py', p))]
    section_tests = None
    for path in paths:
        if path in pr_image_scope.NON_SOURCE_FILES or path.startswith(pr_image_scope.UNRELATED_FOLDERS):
            continue
        if path in ('Dockerfile', '.dockerignore', 'compose.yaml', 'LICENSE'):
            continue
        if path.startswith('.github/workflows/') and path != BROWSER_WORKFLOW:
            continue
        if path in NON_BROWSER_TOOLS or path.startswith('tools/petz/pet_picture/'):
            continue
        if path.startswith(('resources/babyz/', 'resources/petz/voice/', 'web/content/changelog/')):
            continue
        if path.startswith('desktop/'):
            if DESKTOP_EDITOR_FILES.match(path):
                selected['petz'] = True
            continue
        if path == 'tests/shared/requirements.txt':
            return full
        if path.startswith('tests/') or re.fullmatch(r'deploy/test_[^/]+\.py', path):
            if section_tests is None:
                section_tests = browser_test_files(root=root, changed_tests=set(test_paths))
            for group, files in section_tests.items():
                if path in files:
                    selected[group] = True
            continue
        if path == 'tools/shared/build_desktop_editor.mjs':
            selected['petz'] = True
        elif path.startswith(('resources/petz/', 'resources/restored-rooms/',
                              'resources/shared/backyard-ants/', 'resources/shared/widescreen/')):
            selected['petz'] = True
        elif path.startswith('resources/oddballz/'):
            selected['oddballz'] = True
        elif path.startswith('resources/shared/'):
            selected['petz'] = selected['oddballz'] = True
        elif path.startswith('web/petz/') or path.startswith('wasm/') or path in pr_image_scope.PETZ_CONTENT_FILES or path.startswith(pr_image_scope.PETZ_CONTENT_FOLDERS):
            selected['fixtures_petz'] = selected['petz'] = True
            if path in SHARED_CHOOSER_WEB_FILES:
                selected['fixtures_shared'] = True
        elif path == 'web/content/voice-aliases.json':
            selected['fixtures_petz'] = selected['fixtures_babyz'] = selected['petz'] = True
        elif path.startswith('web/oddballz/content/changelog/'):
            selected['oddballz'] = True
        elif path.startswith('web/oddballz/'):
            selected['fixtures_oddballz'] = selected['oddballz'] = True
            if path in SHARED_CHOOSER_WEB_FILES or path.startswith('web/oddballz/icons/'):
                selected['fixtures_shared'] = True
        elif path == 'web/shared/browser-image-maker-desktop.js':
            selected['fixtures_petz'] = selected['petz'] = True
        elif path.startswith(('web/babyz/', 'tools/babyz/')) or path in (
            'server/shared/babyz_house.py', 'web/shared/browser-babyz-desktop.js',
        ):
            selected['fixtures_babyz'] = True
        elif path.startswith('web/games/') or path == 'server/shared/game_chooser.py':
            selected['fixtures_shared'] = True
        elif path.startswith('web/icons/'):
            selected['fixtures_petz'] = selected['fixtures_shared'] = True
        elif path.startswith(('server/oddballz/', 'tools/oddballz/')):
            selected['fixtures_oddballz'] = selected['oddballz'] = True
        elif path.startswith('server/petz/'):
            selected['fixtures_petz'] = selected['petz'] = True
            if path in pr_image_scope.PETZ_SHARED_WITH_ODDBALLZ:
                selected['fixtures_oddballz'] = selected['oddballz'] = True
            if path in pr_image_scope.PETZ_SHARED_WITH_BABYZ:
                selected['fixtures_babyz'] = True
        elif path.startswith('tools/petz/assets/'):
            selected['petz'] = selected['oddballz'] = selected['fixtures_babyz'] = True
        elif path.startswith('tools/petz/'):
            selected['petz'] = True
            if path in pr_image_scope.PETZ_SHARED_WITH_ODDBALLZ:
                selected['oddballz'] = True
            if path in pr_image_scope.PETZ_SHARED_WITH_BABYZ:
                selected['fixtures_babyz'] = True
        elif path in ('tools/shared/prepare_http_compression.py', 'tools/shared/http_brotli.mjs'):
            selected['fixtures_babyz'] = True
        elif path.startswith(('web/', 'server/', 'tools/', 'resources/', 'deploy/')) or path in (
            BROWSER_WORKFLOW, '.gitattributes', 'package.json', 'package-lock.json',
        ):
            return full
    selected['fixtures'] = any(selected[k] for k in ('fixtures_petz', 'fixtures_shared', 'fixtures_babyz', 'fixtures_oddballz'))
    return selected


def affected_games(paths, *, root=ROOT):
    """Return (petz, oddballz) asset jobs needed for the changed paths."""
    scope = browser_scope(paths, root=root)
    return scope['petz'], scope['oddballz']


if __name__ == '__main__':
    try:
        changes = pr_image_scope.changed_paths(json.loads(Path(sys.argv[1]).read_text(encoding='utf8')))
        scope = browser_scope(changes)
    except (OSError, ValueError, KeyError, TypeError, subprocess.CalledProcessError) as error:
        print(f'Checking all browser suites because the comparison failed ({error}).', file=sys.stderr)
        scope = dict.fromkeys(SCOPE_KEYS, True)
    for key in SCOPE_KEYS:
        print(f'{key}={str(scope[key]).lower()}')
