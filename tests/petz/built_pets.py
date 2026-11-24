"""The test pets for Python checks, made by the port's own adoption.

A check builds the pets it needs at its start: build_pets runs tests/petz/build-test-pets.mjs, which adopts each pet
through the port's code and writes <name>.pet. No saved pet file is read. A check names its pets by role (maleCat,
sow: tests/petz/test-pets.js, the one place that names them) and takes each name, file and ID from what the build
returns; names() gives the names of the roles, those of ADOPTION_NAMES too ('adopted', 'secondAdopted', ...), to a
check that adopts its pet through the game's own Adoption Center.
"""
import functools
import json
import os
import shutil
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
NODE = os.environ.get('PETZ_NODE') or shutil.which('node') or 'node'  # PETZ_NODE names another Node.js program


@functools.cache
def names():
    """{role: name} of every test pet and adoption name (tests/petz/test-pets.js), without building one."""
    done = subprocess.run([NODE, str(HERE / 'build-test-pets.mjs'), '--names'], cwd=ROOT, check=True,
                          stdout=subprocess.PIPE, text=True)
    return json.loads(done.stdout.strip().splitlines()[-1])


def pet_id(file):
    """The pet's ID as its file holds it: the first WORD of the header."""
    return int.from_bytes(Path(file).read_bytes()[:2], 'little')


def build_pets(out, *pets, reuse=False):
    """Build each pet into out/<name>.pet, in the order given.

    A pet is a role ('maleCat') or a dict {'role': ROLE, ...} whose other keys change that role's spec (a mother with
    a litter: {'role': 'sow', 'litter': {'sire': 'boar', 'size': 3}}); its name is always the role's.
    reuse: take the pets a build of the same pets has already written to out (its built.json) and build nothing.
    A check that runs under a watchdog builds in its parent process, before the watched child starts, and the child
    asks again with reuse, so the build does not use up the time the check has for itself.

    Each pet after the first is adopted into the home of the one before it, so two pets built one after the other
    have IDs of their own (3000 and 3001). A home holds only that one earlier pet: a third pet gets the first's ID
    again and a fourth the second's. The game gives a pet with a taken ID a new one when it loads the file, so a check
    that imports three or more built pets finds them by name and reads their IDs from the page.
    Returns the builder's rows in the same order: role, name, file (a Path), sha256, bytes (the length),
    stat ({'mtime', 'ctime'} in whole seconds) and, for a mother built with a litter, litter (the newborns' names).
    The same pets give the same bytes on every run.
    """
    args = [pet if isinstance(pet, str) else json.dumps(pet) for pet in pets]
    record = Path(out) / 'built.json'
    kept = json.loads(record.read_text(encoding='utf-8')) if reuse and record.is_file() else None
    if kept is None or kept.get('pets') != args:
        done = subprocess.run([NODE, str(HERE / 'build-test-pets.mjs'), str(out), *args],
                              cwd=ROOT, check=True, stdout=subprocess.PIPE, text=True)
        kept = {'pets': args, 'rows': json.loads(done.stdout.strip().splitlines()[-1])}
        record.write_text(json.dumps(kept), encoding='utf-8')
    rows = kept['rows']
    for row in rows:
        row['file'] = Path(row['file'])
    return rows
