"""The owner's saved test pets for original-resource checks.

Python counterpart of tests/petz/native-fixture-pets.js, with the same pin: checks
read the pinned copy in the git-ignored local/fixture-pets/<PIN>/ by default,
with the live files' times recorded in its stat.json, and
PETZ_FIXTURE_PETS=live reads <PETZ_GAME_DIR>/Adopted Petz instead.
"""
import json
import os
from pathlib import Path

PIN = '2026-11-01'
LIVE = os.environ.get('PETZ_FIXTURE_PETS') == 'live'


def _pinned():
    # The nearest ancestor's local/ folder, so snapshot trees under local/ find the repository's pin.
    here = Path(__file__).resolve().parent
    for folder in (here, *here.parents):
        candidate = folder / 'local' / 'fixture-pets' / PIN
        if candidate.is_dir():
            return candidate
    return here.parent / 'local' / 'fixture-pets' / PIN


FIXTURE_PETS = Path(os.environ.get('PETZ_GAME_DIR', 'D:/Others/Petz 5')) / 'Adopted Petz' if LIVE else _pinned()


def fixture_pet_path(name):
    return FIXTURE_PETS / f'{name}.pet'


def fixture_pet_saved_stat(name):
    """Whole-second {'mtime', 'ctime'} as os.stat reports them (st_ctime is the creation time on Windows)."""
    if LIVE:
        stat = fixture_pet_path(name).stat()
        return {'mtime': int(stat.st_mtime), 'ctime': int(stat.st_ctime)}
    stat = json.loads((FIXTURE_PETS / 'stat.json').read_text(encoding='utf8'))['files'][name]
    ctime = stat['birthtimeMs'] if os.name == 'nt' else stat['ctimeMs']
    return {'mtime': int(stat['mtimeMs'] // 1000), 'ctime': int(ctime // 1000)}
