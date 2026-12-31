"""Select desktop JS editor vs Linux Rust/Tauri checks from the PR diff."""
from __future__ import annotations

import json
from pathlib import Path
import re
import subprocess
import sys

from tools.shared.pr_image_scope import changed_paths

EDITOR_SRC = re.compile(r'^desktop/src/(?:asset-editor|editor-[^/]+)\.js$')
RUST_SRC = re.compile(r'^desktop/src/(?:.+\.rs|smoke\.js|prepare-update\.js|overlay-smoke\.html|installer-hooks\.nsh)$')
RUST_WEB = frozenset({
    'web/petz/browser-desktop-input-region.js',
    'web/petz/browser-desktop-pixels.js',
    'web/petz/browser-desktop-scene.js',
    'web/shared/browser-name-tags.js',
})


def desktop_scope(paths):
    """Return {'editor': bool, 'rust': bool} for changed PR paths; fail closed when unknown."""
    if not paths:
        return {'editor': True, 'rust': True}
    editor = rust = online = False
    for path in paths:
        if path in (
            '.github/workflows/desktop-tests.yml',
            'tools/shared/desktop_test_scope.py',
            'tools/shared/pr_image_scope.py',
        ):
            return {'editor': True, 'rust': True}
        if path.startswith('desktop/online/') or path == 'tools/shared/build_online_desktop.ps1':
            online = True
        elif (EDITOR_SRC.match(path)
                or path.startswith('desktop/tests/')
                or path in ('desktop/package.json', 'package.json', 'package-lock.json',
                            'tools/shared/build_desktop_editor.mjs')):
            editor = True
        elif (RUST_SRC.match(path)
              or re.fullmatch(r'desktop/[^/]+\.conf\.json', path)
              or path in ('desktop/Cargo.toml', 'desktop/Cargo.lock', 'desktop/build.rs')
              or path.startswith(('desktop/icons/', 'desktop/vendor/', 'desktop/assets/', 'web/icons/'))
              or path in RUST_WEB):
            rust = True
        elif path.startswith('desktop/'):
            return {'editor': True, 'rust': True}
        elif path.startswith(('web/', 'tests/')):
            editor = True
    if not (editor or rust or online):
        return {'editor': True, 'rust': True}
    return {'editor': editor, 'rust': rust}


if __name__ == '__main__':
    try:
        changes = changed_paths(json.loads(Path(sys.argv[1]).read_text(encoding='utf8')))
        scope = desktop_scope(changes)
    except (OSError, ValueError, KeyError, TypeError, subprocess.CalledProcessError) as error:
        print(f'Running both desktop checks because the comparison failed ({error}).', file=sys.stderr)
        scope = {'editor': True, 'rust': True}
    print(f"editor={str(scope['editor']).lower()}")
    print(f"rust={str(scope['rust']).lower()}")
