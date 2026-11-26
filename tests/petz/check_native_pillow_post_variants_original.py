"""Original cat/dog pillow and scratching-post sessions using explicit candidate-only resource catalogs."""
import argparse
import os
from pathlib import Path
import subprocess
import sys

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--batch',choices=('redpillows','satinpost','all'),default='all')
    parser.add_argument('--species',choices=('cats','dogs','both'),default='both')
    args=parser.parse_args()
    root=Path(__file__).resolve().parents[2]
    env=dict(os.environ);env.update(PETZ_TOY_SOAK='1',PETZ_TOY_SOAK_UPDATES='100')
    env['PYTHONPATH']=os.pathsep.join([str(root/'tests/petz/fixtures/pillow-post-candidates'),str(root),env.get('PYTHONPATH','')])
    for batch in ('redpillows','satinpost') if args.batch=='all' else (args.batch,):
        env['PETZ_TOY_SOAK_BATCH']=batch
        for species in ('cats','dogs') if args.species=='both' else (args.species,):
            env['PETZ_TOY_SOAK_SPECIES']=species
            result=subprocess.run([str(root/'.venv/Lib/site-packages/playwright/driver/node.exe'),'--experimental-loader','./tests/petz/fixtures/pillow-post-candidates/loader.mjs','--test',f'--test-name-pattern=toy soak: built test {species} with {batch}$','tests/petz/native-toy-soak-original.test.mjs'],cwd=root,env=env)
            if result.returncode:return result.returncode
    return 0

if __name__=='__main__':sys.exit(main())
