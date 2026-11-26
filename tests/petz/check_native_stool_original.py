"""Run the unpublished Short Stool with actual resources, mouse input and cleanup.

From the repository root:
  .venv\\Scripts\\python.exe -m tests.petz.check_native_stool_original --species both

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
 parser.add_argument('--species',choices=('cats','dogs','both'),default='both')
 args=parser.parse_args()
 root=Path(__file__).resolve().parents[2]
 fixture=root/'tests/petz/fixtures/stool-candidate'
 node=root/'.venv/Lib/site-packages/playwright/driver/node.exe'
 environment=dict(os.environ)
 environment.update(PETZ_TOY_SOAK='1',PETZ_TOY_SOAK_BATCH='stool',PETZ_TOY_SOAK_UPDATES='100')
 environment['PYTHONPATH']=os.pathsep.join([str(fixture),str(root),environment.get('PYTHONPATH','')])
 for species in ('cats','dogs') if args.species=='both' else (args.species,):
  environment['PETZ_TOY_SOAK_SPECIES']=species
  result=subprocess.run([str(node),'--experimental-loader','./tests/petz/fixtures/stool-candidate/loader.mjs','--test',f'--test-name-pattern=toy soak: built test {species} with stool','tests/petz/native-toy-soak-original.test.mjs'],cwd=root,env=environment)
  if result.returncode:return result.returncode
 return 0
if __name__=='__main__':sys.exit(main())
