"""Select browser jobs from both sides of the PR diff, without reading game files."""
import json
from pathlib import Path
import subprocess
import sys

from tools.shared.pr_image_scope import changed_paths


def affected_games(paths):
    """Shared dependencies exercise both bundles. Generated fixtures cover all games together."""
    if not paths:
        return True, True
    petz = oddballz = False
    for path in paths:
        if path.startswith(('web/babyz/', 'server/babyz/', 'tools/babyz/', 'tests/babyz/')):
            continue
        if path.startswith(('desktop/src/', 'web/petz/', 'server/petz/', 'tests/petz/', 'resources/petz/', 'resources/restored-rooms/')):
            petz = True
        elif path.startswith(('web/oddballz/', 'server/oddballz/', 'tests/oddballz/', 'tools/oddballz/', 'resources/oddballz/')):
            oddballz = True
        elif path.startswith(('web/', 'server/', 'tests/', 'tools/', 'resources/', 'deploy/', 'wasm/')) or path in (
            '.github/workflows/browser-tests.yml', '.gitattributes', 'package.json', 'package-lock.json'
        ):
            return True, True
    return petz, oddballz


if __name__ == '__main__':
    try:
        changes = changed_paths(json.loads(Path(sys.argv[1]).read_text(encoding='utf8')))
    except (OSError, ValueError, KeyError, TypeError, subprocess.CalledProcessError) as error:
        print(f'Checking both game bundles because the comparison failed ({error}).', file=sys.stderr)
        changes = None
    petz, oddballz = affected_games(changes)
    print(f'petz={str(petz).lower()}')
    print(f'oddballz={str(oddballz).lower()}')
