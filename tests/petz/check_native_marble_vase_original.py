"""Isolated original Marble Vase Case/pickup/update/retirement acceptance.

  .venv\Scripts\python.exe -m tests.petz.check_native_marble_vase_original --species both
  .venv\Scripts\python.exe -m tests.petz.check_native_marble_vase_original --species both --flowers

Only child-process resource inventories and their exact resource byte ceiling
are extended. Original files, published catalogs and native RNG are unchanged.
"""
import argparse
import os
from pathlib import Path
import subprocess
import sys


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.set_defaults(batch='vase')
    parser.add_argument('--species', choices=('cats', 'dogs', 'both'), default='both')
    parser.add_argument('--contents', action='store_true', help='Select native flower growth and Host admission before real filled-Vase carry input')
    parser.add_argument('--flowers', action='store_true', help='Owner request: every flower kind released into the Vase, saved and restored')
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[2]
    environment = dict(os.environ)
    if args.contents: environment['PETZ_VASE_CONTENTS'] = '1'
    if args.flowers: environment['PETZ_VASE_FLOWERS'] = '1'
    environment.update(PETZ_TOY_SOAK='1', PETZ_TOY_SOAK_BATCH=args.batch, PETZ_TOY_SOAK_UPDATES='100')
    environment['PYTHONPATH'] = os.pathsep.join([
        str(root / 'tests/petz/fixtures/marble-vase-candidate'), str(root), environment.get('PYTHONPATH', '')])
    for species in ('cats', 'dogs') if args.species == 'both' else (args.species,):
        environment['PETZ_TOY_SOAK_SPECIES'] = species
        result = subprocess.run([
            str(root / '.venv/Lib/site-packages/playwright/driver/node.exe'),
            '--experimental-loader', './tests/petz/fixtures/marble-vase-candidate/loader.mjs', '--test',
            f'--test-name-pattern=toy soak: saved test {species} with {args.batch}$',
            'tests/petz/native-toy-soak-original.test.mjs'], cwd=root, env=environment)
        if result.returncode:
            return result.returncode
    return 0


if __name__ == '__main__':
    sys.exit(main())
