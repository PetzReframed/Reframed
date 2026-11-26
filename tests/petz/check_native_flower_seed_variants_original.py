"""Original cat/dog flower seed boxes, actual child extraction and cleanup."""
import argparse
import os
from pathlib import Path
import subprocess
import sys

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--species',choices=('cats','dogs','both'),default='both')
    parser.add_argument('--restore',action='store_true',help='Also run explicit native restoration/growth components with original films')
    args=parser.parse_args()
    root=Path(__file__).resolve().parents[2]
    env=dict(os.environ)
    env.update(PETZ_TOY_SOAK='1',PETZ_TOY_SOAK_UPDATES='100',PETZ_TOY_SOAK_BATCH='flowerseeds')
    if args.restore:env['PETZ_TOY_SOAK_SEED_RESTORE']='1'
    env['PYTHONPATH']=os.pathsep.join([str(root/'tests/petz/fixtures/flower-seed-candidates'),str(root),env.get('PYTHONPATH','')])
    for species in ('cats','dogs') if args.species=='both' else (args.species,):
        env['PETZ_TOY_SOAK_SPECIES']=species
        result=subprocess.run([str(root/'.venv/Lib/site-packages/playwright/driver/node.exe'),'--experimental-loader','./tests/petz/fixtures/flower-seed-candidates/loader.mjs','--test',f'--test-name-pattern=toy soak: built test {species} with flowerseeds$','tests/petz/native-toy-soak-original.test.mjs'],cwd=root,env=env)
        if result.returncode:return result.returncode
    return 0

if __name__=='__main__':sys.exit(main())
