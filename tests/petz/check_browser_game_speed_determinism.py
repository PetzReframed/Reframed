"""Options > Game Speed determinism: N updates at 2x and 3x give exactly the world of N updates at Normal.

Runs the virtual-time Application startup case (check_browser_application_startup.py)
once per speed and compares the final display hash, the native RNG draws and
digest, the Shell tick and the frame publications.
usage: python -m tests.petz.check_browser_game_speed_determinism --updates 60 [--worker] [--speeds 1,2,3]"""
import argparse,json,tempfile,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from native_application_startup_payload import application_startup_payload
from server.petz.native_application_bundle import export_application_bundle
from check_browser_application_startup import run_startup


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--updates',type=int,default=60,choices=range(2,1001),metavar='2..1000')
    parser.add_argument('--worker',action='store_true')
    parser.add_argument('--speeds',default='1,2,3')
    arguments=parser.parse_args();speeds=[int(s) for s in arguments.speeds.split(',')]
    with tempfile.TemporaryDirectory(prefix='petz-startup-bundle-') as directory:
        bundle=Path(directory);export_application_bundle(application_startup_payload(),bundle)
        rows={}
        for speed in speeds:
            result=run_startup(arguments.updates,True,arguments.worker,bundle,False,speed)
            rows[speed]={'display':result['finalDisplay']['hash'],'random':result['random'],'tick':[result['initialTick'],result['finalTick']],'publications':result['publications'],'updates':result['updates']}
            print(json.dumps({'speed':speed,**rows[speed]}),flush=True)
    base=rows[speeds[0]]
    for speed in speeds[1:]:
        assert rows[speed]==base,(speeds[0],base,speed,rows[speed])
    print(f"PASS {arguments.updates} updates identical at speeds {speeds} ({'worker' if arguments.worker else 'main'} runtime)",flush=True)


if __name__ == '__main__':
    main()
