"""Travel paint frame determinism (main runtime): the frame the page paints before a travel scene is built changes no game state.

On the main thread a scene queued while the timer runs (Go To, Adopt Now, the Case) makes the
timer that builds it wait for one animation frame, so the page's "Building <scene>..." line and
its ring are painted first (browser-native-application.js afterPresentation). This runs the
virtual-time Application startup case (check_browser_application_startup.py) with the Family
Room queued after update --at, once as the page runs it (an onSceneLoad owner: the frame is
waited for) and once without one (no wait), and compares the final display hash, the native
RNG draws and digest, the Shell tick, the frame publications and the scene reached. The
bundle is the startup case's with every font size and style (the Family Room's Case labels).
usage: python -m tests.petz.check_browser_travel_paint_determinism --updates 60 --at 20"""
import argparse,json,tempfile,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).parent))
from server.petz.import_assets import load_project_assets
from server.petz.native_application_resources import application_startup_payload
from server.petz.native_font_resources import native_font_resource_packet
from server.petz.native_application_bundle import export_application_bundle
from check_browser_application_startup import run_startup


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--updates',type=int,default=60,choices=range(2,1001),metavar='2..1000')
    parser.add_argument('--at',type=int,default=20)
    parser.add_argument('--scene',default='Family Room')
    arguments=parser.parse_args()
    assert 0<arguments.at<arguments.updates-1,arguments.at
    with tempfile.TemporaryDirectory(prefix='petz-startup-bundle-') as directory:
        store=load_project_assets();ids=[next(k for k,v in store.breeds.items() if v[1].name==name) for name in ['Alley Cat.cat','Dalmatian.dog']]
        bundle=Path(directory);export_application_bundle(application_startup_payload(store,breed_ids=ids,fonts=native_font_resource_packet(splash=True,banner=True)),bundle)
        rows={}
        for report in (True,False):
            result=run_startup(arguments.updates,True,False,bundle,travel={'at':arguments.at,'scene':arguments.scene,'report':report})
            travel=result['travel']
            rows[report]={'display':result['finalDisplay']['hash'],'random':result['random'],'tick':[result['initialTick'],result['finalTick']],'publications':result['publications'],'updates':result['updates'],'scene':travel['scene']}
            print(json.dumps({'paintFrame':report,**rows[report],'loads':travel['loads'],'framesBeforeBuild':travel['framesBeforeBuild']}),flush=True)
            assert travel['scene']==arguments.scene,travel
            if report:
                assert travel['loads'][-1]['scene']==arguments.scene and travel['loads'][-1]['tick']==arguments.at-1,travel  # the startup scene is reported too (the page ignores it)
                assert travel['framesBeforeBuild']>=1,travel
            else:
                assert travel['loads']==[],travel
    assert rows[True]==rows[False],rows
    print(f"PASS travel to {arguments.scene} after update {arguments.at} of {arguments.updates}: identical with and without the paint frame (main runtime)",flush=True)


if __name__ == '__main__':
    main()
