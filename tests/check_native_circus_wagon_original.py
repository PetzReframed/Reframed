"""Run native Wagon first-fill/save/reload with the isolated Circus toy catalog."""
import os
from pathlib import Path
import subprocess
import sys

def main():
    root=Path(__file__).resolve().parents[1]
    environment=dict(os.environ)
    environment['PYTHONPATH']=os.pathsep.join([str(root/'tests/fixtures/circus-toy-candidates'),str(root),environment.get('PYTHONPATH','')])
    return subprocess.run([str(root/'.venv/Lib/site-packages/playwright/driver/node.exe'),
        '--experimental-loader','./tests/fixtures/circus-toy-candidates/loader.mjs',
        '--test','--test-name-pattern=original Circus Wagon','tests/native-circus-wagon-original.test.mjs'],
        cwd=root,env=environment).returncode

if __name__=='__main__':sys.exit(main())
