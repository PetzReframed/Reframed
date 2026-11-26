"""The test pets for Python checks, made by the port's own adoption.

A check builds the pets it needs at its start: build_pets runs tests/petz/build-test-pets.mjs, which adopts each pet
through the port's code and writes <name>.pet. No saved pet file is read. A check names its pets by role (maleCat,
sow: tests/petz/test-pets.js, the one place that names them) and takes each name, file and ID from what the build
returns; names() gives the names of the roles, those of ADOPTION_NAMES too ('adopted', 'secondAdopted', ...), to a
check that names a pet in the game (an adoption through the game's own Adoption Center, a litter: newborn_names(), a
rename), and those of LEGACY_NAMES ('petzII', 'catz1', 'dogz1', ...) to a check that writes a pet file of an older
game itself.
A unit test asks names() as a check does: it starts Node once in a process (build-test-pets.mjs --names reads only
tests/petz/test-pets.js, no asset and no game file), so the table stays the one place that names the pets.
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


def newborn_names():
    """The names a check types into a litter's birth certificate (dialog 188), one per name field (four at most): those
    of ADOPTION_NAMES in their order, as a test types no pet's name of its own. Its owner field (1198) is no pet's."""
    return [names()[role] for role in ('adopted', 'secondAdopted', 'thirdAdopted', 'fourthAdopted')]


def test_pets_dir():
    """The folder of the pets built for a check that has no output option of its own: PETZ_TEST_PETS_DIR, or
    local/test-pets of the repository."""
    return Path(os.environ.get('PETZ_TEST_PETS_DIR') or ROOT / 'local' / 'test-pets')


@functools.cache
def pet_rows(*roles):
    """{role: row of build_pets} of the roles built together, in that order, under test_pets_dir() in a folder named
    after them. A build of the same roles already there is taken as it is (reuse): the same roles give the same bytes."""
    rows = build_pets(test_pets_dir() / '-'.join(roles), *roles, reuse=True)
    return {row['role']: row for row in rows}


def pet_files(*roles):
    """{role: file} of pet_rows(*roles)."""
    return {role: row['file'] for role, row in pet_rows(*roles).items()}


def pet_files_named(*roles):
    """{name: file} of pet_rows(*roles), keyed by the pets' names (each file is <name>.pet)."""
    return {row['name']: row['file'] for row in pet_rows(*roles).values()}


def sample_pets():
    """The development server's sample pets (server/shared/server.py PET_SAMPLES, served from local/pet-samples): the
    male dog and the second female cat, built together and copied there as Dog.pet and Cat.pet. {file name: Path}."""
    files, folder, samples = pet_files('maleDog', 'secondFemaleCat'), ROOT / 'local' / 'pet-samples', {}
    folder.mkdir(parents=True, exist_ok=True)
    for role, name in (('maleDog', 'Dog.pet'), ('secondFemaleCat', 'Cat.pet')):
        target, data = folder / name, files[role].read_bytes()
        if not target.is_file() or target.read_bytes() != data:
            target.write_bytes(data)
        samples[name] = target
    return samples


def pet_id(file):
    """The pet's ID as its file holds it: the first WORD of the header."""
    return int.from_bytes(Path(file).read_bytes()[:2], 'little')


def build_pets(out, *pets, reuse=False):
    """Build each pet into out/<name>.pet, in the order given.

    A pet is a role ('maleCat') or a dict {'role': ROLE, ...} whose other keys change that role's spec (a mother with
    a litter: {'role': 'sow', 'litter': {'sire': 'boar', 'size': 3}}); its name is always the role's. 'petz4': True
    writes the pet in Petz 4's form (a pig or a bunny with 'pigsBunnies': False, the breed paths Petz 4 has).
    {'role': 'maleCat', 'femaleCat', 'maleDog' or 'femaleDog', 'lived': True} writes the save of that pet after the
    male and the female of its species have lived together (tests/petz/native-lived-in-pet-fixture.js): an event history,
    learned associations and their relationship. A pet of 50 or more carries the Happy Pet Certificate unless its dict has
    'certificate': False (tests/petz/native-built-pet-fixture.js).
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
