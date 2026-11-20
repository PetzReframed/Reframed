"""Run the unpublished Circus Cannon and Confetti with actual resources, mouse input and cleanup.

From the repository root:
  .venv\\Scripts\\python.exe -m tests.petz.check_native_circus_toys_original --species both

Only the two child-process catalogs are extended. No source/catalog files or
original resources are changed, and native RNG/goals are not substituted.
"""
import argparse
import os
from pathlib import Path
import subprocess
import sys

def main():
 parser=argparse.ArgumentParser(description=__doc__)
 parser.add_argument('--batch',choices=('confetti','cannon'),default='confetti')
 parser.add_argument('--species',choices=('cats','dogs','both'),default='both')
 args=parser.parse_args()
 root=Path(__file__).resolve().parents[2]
 fixture=root/'tests/petz/fixtures/circus-toy-candidates'
 node=root/'.venv/Lib/site-packages/playwright/driver/node.exe'
 environment=dict(os.environ)
 environment.update(PETZ_TOY_SOAK='1',PETZ_TOY_SOAK_BATCH=args.batch,PETZ_TOY_SOAK_UPDATES='100')
 environment['PYTHONPATH']=os.pathsep.join([str(fixture),str(root),environment.get('PYTHONPATH','')])
 for species in ('cats','dogs') if args.species=='both' else (args.species,):
  environment['PETZ_TOY_SOAK_SPECIES']=species
  result=subprocess.run([str(node),'--experimental-loader','./tests/petz/fixtures/circus-toy-candidates/loader.mjs','--test',f'--test-name-pattern=toy soak: saved test {species} with {args.batch}','tests/petz/native-toy-soak-original.test.mjs'],cwd=root,env=environment)
  if result.returncode:return result.returncode
 return 0
if __name__=='__main__':sys.exit(main())
