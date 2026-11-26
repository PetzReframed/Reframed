"""Original cat/dog Sunflower Seeds sessions: Case retrieval, real extraction, planting, growth and cleanup."""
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
    env=dict(os.environ)
    env.update(PETZ_TOY_SOAK='1',PETZ_TOY_SOAK_UPDATES='100',PETZ_TOY_SOAK_BATCH='sunflowerseeds')
    env['PYTHONPATH']=os.pathsep.join([str(root/'tests/petz/fixtures/legacy-sunflower-seeds-candidate'),str(root),env.get('PYTHONPATH','')])
    for species in ('cats','dogs') if args.species=='both' else (args.species,):
        env['PETZ_TOY_SOAK_SPECIES']=species
        result=subprocess.run([str(root/'.venv/Lib/site-packages/playwright/driver/node.exe'),'--import','./tests/petz/fixtures/legacy-sunflower-seeds-candidate/register.mjs','--test',f'--test-name-pattern=toy soak: built test {species} with sunflowerseeds$','tests/petz/native-toy-soak-original.test.mjs'],cwd=root,env=env)
        if result.returncode:return result.returncode
    return 0

if __name__=='__main__':sys.exit(main())
