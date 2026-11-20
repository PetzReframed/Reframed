"""Isolated original Xmas family Case/pickup/update/retirement acceptance.

  .venv\Scripts\python.exe -m tests.petz.check_native_xmas_original --species both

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
    parser.add_argument('--batch', choices=('xmastree','xmasornaments','xmaslights','all'), default='all')
    parser.add_argument('--species', choices=('cats', 'dogs', 'both'), default='both')
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[2]
    environment = dict(os.environ)
    environment.update(PETZ_TOY_SOAK='1', PETZ_TOY_SOAK_BATCH=args.batch, PETZ_TOY_SOAK_UPDATES='100')
    environment['PYTHONPATH'] = os.pathsep.join([
        str(root / 'tests/petz/fixtures/xmas-family-candidate'), str(root), environment.get('PYTHONPATH', '')])
    for batch in ('xmastree','xmasornaments','xmaslights') if args.batch=='all' else (args.batch,):
      environment['PETZ_TOY_SOAK_BATCH']=batch
      for species in ('cats', 'dogs') if args.species == 'both' else (args.species,):
          environment['PETZ_TOY_SOAK_SPECIES'] = species
          result = subprocess.run([
              str(root / '.venv/Lib/site-packages/playwright/driver/node.exe'),
              '--experimental-loader', './tests/petz/fixtures/xmas-family-candidate/loader.mjs', '--test',
              f'--test-name-pattern=toy soak: saved test {species} with {batch}$',
              'tests/petz/native-toy-soak-original.test.mjs'], cwd=root, env=environment)
          if result.returncode:
              return result.returncode
    return 0


if __name__ == '__main__':
    sys.exit(main())
