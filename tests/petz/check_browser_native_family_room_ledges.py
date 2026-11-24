"""Family Room ledges and scenery look-at targets, on the production page.

The built test male cat with the built test female dog (--pets mixed, the default) or the
built test cat pair (--pets cats; made for the run, fresh browser storage) start through the
original Intro and are admitted from the Case into the Family Room. (A cat pair can
conceive, and its Hart announcement, Sprite_Hart, then updates in the room; a cat and a dog
do not mate.) The world
then runs --updates world updates with the pets playing on their own: the report counts the
updates each pet spent bouncing to a dock (State 19), jumping to or from a ledge (47) and on
a ledge (48), and the objects their scripts looked at (+3384) and aimed at (+3374).

Every 60 updates each pet's script look-at target (+3384) is pointed at the next of the
room's scenery actors (Area +c6c Fire, +c70 Window, +c74 Snow, +c78 Rain, +c7c
DayToCloudy), so PopScript 4826c0 asks that actor's +34 GetDrawPoint and +28
draw rectangle as it did for the Window when the pet left a ledge (the reported fault at
tick 416). The check fails on any native fault, and when no update was spent on a ledge.

--runtime worker|main|both (default both), --pets mixed|cats, --updates N (default 3000), --report PATH."""
import argparse, json, threading, time
from collections import Counter
from pathlib import Path
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets, ASSET_ROOT
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_scene_soak import Session, PAIRS, Fault, build_session_pets, built_pets_folder

SCENERY = (0xc6c, 0xc70, 0xc74, 0xc78, 0xc7c)
LEDGE_STATES = (19, 47, 48)
# Each pet's state, its +3374/+3384 targets (named by module table) and whether it is in the Family Room.
TARGETS = """async R=>{const {isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js');const {world,manager}=R.owners,area=world.global66a820;
 const name=o=>{if(o===null||o===0||o===undefined)return null;try{const t=o.execution.field0;if(isNativeBreedVtable(t))return'pet';for(const n of[0xc6c,0xc70,0xc74,0xc78,0xc7c])if(area['field'+n.toString(16)]===o)return'Area+'+n.toString(16);return(t.module?.container??'EXE')+':'+(t.rva??t.address).toString(16);}catch{return'object';}};
 return manager.actors.slice(0,manager.actorCount).filter(a=>{try{return a&&isNativeBreedVtable(a.execution.field0);}catch{return false;}}).map(a=>{const s=a.execution;
  return{id:s.field3694&65535,state:s.field3d04,look:name(s.field3384),aim:name(s.field3374),home:s.field3b58?.fieldc===area};});}"""
# Points each pet's look-at target (+3384) at the Area's scenery actor at the given link offset.
LOOK = """async(R,C,G,offset)=>{const {isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js');const {world,manager}=R.owners,area=world.global66a820,target=area['field'+offset.toString(16)];
 if(!target)return 0;let n=0;for(const a of manager.actors.slice(0,manager.actorCount)){try{if(a&&isNativeBreedVtable(a.execution.field0)&&a.execution.field3b58?.fieldc===area){a.execution.field3384=target;n++;}}catch{}}return n;}"""


def soak(browser, origin, runtime, pets, updates, log):
    out = {'runtime': runtime, 'states': Counter(), 'looks': Counter(), 'aims': Counter(), 'pointed': Counter(), 'fault': None}
    session = Session(browser, origin, runtime, [row['file'].name for row in build_session_pets(pets)], log)
    try:
        if session.state()['area'] != 'Family Room': session.go('Family Room')
        session.admit_all(len(pets)); session.rest(); out['runtime'] = session.runtime
        start = session.tick(); done = 0; turn = 0; last = time.monotonic()
        while done < updates:
            if done >= 60 * (turn + 1):
                offset = SCENERY[turn % len(SCENERY)]; turn += 1
                out['pointed'][f'Area+{offset:x}'] += native(session.page, LOOK, offset)
            session.wait(5)
            done = session.tick() - start
            for p in native(session.page, TARGETS):
                out['states'][p['state']] += 1
                if p['look']: out['looks'][p['look']] += 1
                if p['aim']: out['aims'][p['aim']] += 1
            if time.monotonic() - last > 60:
                last = time.monotonic(); log(f"  {out['runtime']}: {done}/{updates} updates, ledge samples {sum(out['states'][s] for s in LEDGE_STATES)}")
        session.check(); out['updates'] = done
    except Fault as fault:
        out['fault'] = str(fault); out['tick'] = session.tick()
    finally:
        session.close()
    out['ledgeSamples'] = {s: out['states'][s] for s in LEDGE_STATES}
    for key in ('states', 'looks', 'aims', 'pointed'): out[key] = {str(k): v for k, v in out[key].most_common()}
    return out


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main', 'both'], default='both')
    parser.add_argument('--pets', choices=['mixed', 'cats'], default='mixed')
    parser.add_argument('--updates', type=int, default=3000)
    parser.add_argument('--assets-dir', type=Path, default=ASSET_ROOT)
    parser.add_argument('--report', type=Path)
    parser.add_argument('--out', type=Path, help='folder for the pets built for the run (default local/built-pets)')
    args = parser.parse_args()
    if args.out: built_pets_folder(args.out / 'pets')
    base = handler_for(load_project_assets(args.assets_dir), application_bundle_root=args.assets_dir / 'native-application', runtime_config={'hidden': [], 'disabled': [], 'skipPregame': False})

    class Handler(base):
        def log_message(self, *a): pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    log = lambda line: print(time.strftime('%H:%M:%S ') + line, flush=True)
    results = []
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True)
            try:
                for runtime in (['worker', 'main'] if args.runtime == 'both' else [args.runtime]):
                    log(f'{runtime}: Family Room ledges')
                    results.append(soak(browser, f'http://127.0.0.1:{server.server_port}', runtime, PAIRS[args.pets], args.updates, log))
                    if args.report: args.report.write_text(json.dumps(results, indent=1))
                    log(f"  {results[-1]['runtime']}: {'FAULT ' + results[-1]['fault'][:800] if results[-1]['fault'] else 'clean'}, ledge samples {results[-1]['ledgeSamples']}")
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()
    print(json.dumps(results, indent=1), flush=True)
    if any(r['fault'] for r in results): raise SystemExit(1)
    if any(not sum(r['ledgeSamples'].values()) for r in results): raise SystemExit('no update was spent on a ledge')


if __name__ == '__main__':
    main()
