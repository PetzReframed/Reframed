"""A hungry cat walks up to a food bowl and eats without shoving it, on the production page.

Plan 24 (eatDrinkFromBowl) fix (original-game/bug-fixes.md, "Plan 24 sorts the pet behind the bowl before it docks"): on every
update of the walk up to the bowl (phase 1, which phase 0 starts: the first approach and every walk back after a
failed dock or after eating) the port marks the pet for re-sorting (+3b78), so the scene sort (4c1ce0) orders it
against the bowl by depth while they overlap. The original keeps an overlapping pair in its old order: a pet that
crosses its bowl from behind stays drawn behind it, and once its bottom is more than 10 pixels nearer the camera the
bowl's physics (AlpoSprite::DoDefaultPhysics, 4aa17d onward) shoves the bowl.

Its own server on a free port with skipPregame; every browser is headless with --disable-gpu. The check adopts an
Orange Shorthair through Pick A Pet (Family Room), places a Red Cat Food Bowl at (540, 400), clear of the Case,
through the room's own toy initialization (Host::InitFillToyz) and lowers the cat's fullness trait to 5 (synthetic),
as tests/petz/native-pet-bowl-eating-original.test.mjs does. Ordinary updates then decide what he does: no goal, plan,
walk or position is forced. A world hook runs after each scene sort (the game's own sort, then the probe) and
records, during the eating goal (goal 23): State 37 entries, the walks up (phase 1), every update of a walk on which
he is over the bowl with his bottom more than 10 pixels below the bowl's (a crossing), and every release of the bowl
(its Alpo state turning 3) with the sprites the resting-toy rule names (before the bowl in the Area's list, over its
rectangle, more than 10 pixels below its bottom). Required within --updates updates:
- no page or runtime error;
- he eats (State 37), and --after updates then run;
- on every crossing he is drawn in front of the bowl (later in the Area's list);
- no release of the bowl names him.
Whether a walk crosses the bowl is his own course: a run may have none, and the counts are printed. The deterministic
crossing is in tests/petz/native-pet-bowl-eating-original.test.mjs. Evidence (evidence.json, screenshots) goes to
--out/<runtime>.

  set PYTHONPATH=.;local/hooks/pyhook
  .venv\\Scripts\\python.exe -m tests.petz.check_browser_native_food_bowl_walk_up --runtime worker --out local/<new folder>
"""
import argparse
import json
import sys
import threading
import time
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_goto import SNAPSHOT
from tests.petz.check_browser_rehoming import adopt
from tests.petz.built_pets import names

# The adopted cat (the one breed actor in the Area), the bowl placed by InitFillToyz, fullness trait 1 lowered.
SETUP = r"""async(R,C,G,arg)=>{const{world,heap,manager}=R.owners,{createNativeHostToyInitialization}=await import('/petz/native-host-toy-initialization.js'),{createNativeHeapRecordViews}=await import('/petz/native-actor-storage.js'),
 {isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js'),{nativePetzInfoTraits}=await import('/petz/native-petz-info-storage.js'),area=world.global66a820,box=e=>[e.field140,e.field144,e.field148,e.field14c];
 const cats=manager.actors.slice(0,manager.actorCount).filter(a=>{try{return a&&isNativeBreedVtable(a.execution.field0)&&a.execution.field3b64===area;}catch{return false;}});
 if(cats.length!==1)return{cats:cats.length};const cat=cats[0],raw=heap.registerStackStorage(new Uint8Array(8)),p=createNativeHeapRecordViews(heap,raw).record(0,8);let bowl;
 try{p.field0=arg.x;p.field4=arg.y;bowl=createNativeHostToyInitialization(world).initialize(area,Uint8Array.from(arg.name+'\0',ch=>ch.charCodeAt(0)),0,p);}finally{heap.releaseStackStorage(raw);}
 if(!bowl)return{cats:1,bowl:null};nativePetzInfoTraits(cat.execution.field4b64.field9b0.field0)[1].field4=arg.fullness;G.bowlWalkActors={cat,bowl};
 return{cats:1,area:(b=>String.fromCharCode(...b.slice(0,b.indexOf(0))))(area.field32a),cat:heap.token(cat),bowl:heap.token(bowl),catRect:box(cat.execution),bowlRect:box(bowl.execution),amount:bowl.execution.field3c6c};}"""
# After each top-level scene sort of the Area: the probe described above (the sort itself is the game's own). It is
# installed before SETUP and starts with the first sort after it.
HOOK = r"""async(R,C,G)=>{const{createNativeWorldSceneOrder}=await import('/petz/native-world-scene-order.js'),{world,heap}=R.owners;
 const log=G.bowlWalk={updates:0,eats:0,eatenAt:null,walks:0,walkUpdates:0,crossings:[],behind:[],releases:[],phases:[]};let last=null;
 const box=e=>[e.field140,e.field144,e.field148,e.field14c],safe=o=>{try{return box(o.execution);}catch{return null;}},over=(r,q)=>r[0]<q[2]&&r[1]<q[3]&&r[2]>q[0]&&r[3]>q[1];
 function probe(scene){if(scene!==world.global66a820||!G.bowlWalkActors)return;const{cat,bowl}=G.bowlWalkActors,tick=world.getShlGlobals().field368,s=cat.execution,b=bowl.execution;log.updates++;
  const g=s.field3d50?.field14?.[0],goal=g?g.field4:null,plan=g?g.field44:null,phase=g?.field40?.field38??null,state=s.field3d04,n=scene.field114,list=scene.field110,order=[];
  for(let i=0;i<n;i++)order.push(heap.readPointer(list,i*4));const bi=order.indexOf(bowl),pi=order.indexOf(cat),bb=box(b),pb=box(s);
  if(goal===23){
   const key=plan+'/'+phase+'/'+state;if(log.phases.at(-1)?.key!==key&&log.phases.length<300)log.phases.push({tick,key,pet:pb,bowl:bb});
   if(state===37&&last?.state!==37){log.eats++;log.eatenAt??=tick;}
   const walking=last?.goal===23&&last.phase===1;if(phase===1&&!walking)log.walks++;
   // The first update of a walk is left out: a bowl the cat let go of is ordered against him for that one sort
   // (DetachSprites 4b6ee0), until its own next update releases that order (SetHolder 4a87c6).
   if(phase===1&&walking){log.walkUpdates++;
    if(pi>=0&&bi>=0&&over(pb,bb)&&pb[3]>bb[3]+10){const row={tick,front:pi>bi,pi,bi,pet:pb,bowl:bb};if(log.crossings.length<400)log.crossings.push(row);if(!row.front&&log.behind.length<50)log.behind.push(row);}}
   if(b.field3c10===3&&last&&last.bowlState!==3){const named=last.before.filter(({o,r})=>[r,safe(o)].some(q=>q&&over(q,last.bowl)&&q[3]>last.bowl[3]+10)).map(({o})=>o===cat?'pet':'other');
    if(log.releases.length<200)log.releases.push({tick,phase:last.phase,by:[...new Set(named)].sort().join('+')||'none',order:last.order});}}
  last={goal,phase,state,bowlState:b.field3c10,bowl:bb,order:s.field3b7c?.fieldc===bowl,before:bi<0?[]:order.slice(0,bi).map(o=>({o,r:safe(o)}))};}
 world.updateWorldSceneCollisions=(scene,force)=>{createNativeWorldSceneOrder(world).sort(scene,force);try{probe(scene);}catch(error){log.probeError??=String(error?.stack??error).slice(0,400);}};return true;}"""
SUMMARY = r"""async(R,C,G)=>{const l=G.bowlWalk,{world}=R.owners;return{tick:world.getShlGlobals().field368,updates:l.updates,eats:l.eats,eatenAt:l.eatenAt,walks:l.walks,walkUpdates:l.walkUpdates,crossings:l.crossings.length,front:l.crossings.filter(c=>c.front).length,behind:l.behind,releases:l.releases,probeError:l.probeError??null,amount:G.bowlWalkActors.bowl.execution.field3c6c};}"""


def run(browser, origin, runtime, out, updates, after):
    e = {'runtime': runtime}
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page, errors, poll, _ = start(context, origin, runtime)

        def tick():  # the update count; a game that stopped fails the check with its own error
            state = page.evaluate(SNAPSHOT)
            if state['error']: raise RuntimeError(state['error'])
            return state['tick']
        e['actualRuntime'] = 'worker' if application_worker(page) else 'main'; assert e['actualRuntime'] == runtime, e
        e['adopted'] = adopt(page, poll, tick, 'Orange Shorthair', names()['adopted'], 'Tester')
        page.mouse.move(1150, 60)
        native(page, 'R=>R.gameSpeed.choose(1)'); native(page, HOOK)
        e['setup'] = native(page, SETUP, {'name': 'Red Cat Food Bowl', 'x': 540, 'y': 400, 'fullness': 5})
        assert e['setup'].get('cats') == 1 and e['setup'].get('bowl') and e['setup']['area'] == 'Family Room', ('setup', e['setup'])
        native(page, 'R=>R.gameSpeed.choose(3)'); first = tick(); shot = False
        while True:
            page.wait_for_timeout(200); row = native(page, SUMMARY)
            if errors or row['probeError']: break
            if row['crossings'] and not shot: page.screenshot(path=str(out / 'crossing.png')); shot = True
            if row['eatenAt'] is not None and row['tick'] - row['eatenAt'] >= after: break
            if row['tick'] - first >= updates: break
        native(page, 'R=>R.gameSpeed.choose(1)'); page.screenshot(path=str(out / 'end.png'))
        e['summary'] = row; e['log'] = native(page, 'async(R,C,G)=>({phases:G.bowlWalk.phases,crossings:G.bowlWalk.crossings.slice(0,60),releases:G.bowlWalk.releases})'); e['errors'] = errors
        assert not errors, errors
        assert row['probeError'] is None, row['probeError']
        assert row['eats'] >= 1, ('the cat never ate', row)
        assert not row['behind'], ('the walking cat drawn behind the bowl while more than 10 pixels nearer the camera', row['behind'][:5])
        assert not [r for r in row['releases'] if 'pet' in r['by'].split('+')], ('the cat shoved his bowl', row['releases'])
        return e
    finally:
        (out / 'evidence.json').write_text(json.dumps(e, indent=1), encoding='utf-8')
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--out', required=True, help='a new folder for evidence')
    parser.add_argument('--updates', type=int, default=3000, help='most updates observed')
    parser.add_argument('--after', type=int, default=300, help='updates observed after he first eats')
    args = parser.parse_args()
    out = Path(args.out) / args.runtime; out.mkdir(parents=True, exist_ok=False)
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True})

    class Handler(base):
        def log_message(self, *a): pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge', headless=True, args=['--disable-gpu'])
            try:
                started = time.monotonic(); result = run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, out, args.updates, args.after)
                s = result['summary']
                print(json.dumps({'stage': 'food-bowl-walk-up-accepted', 'runtime': args.runtime, 'seconds': round(time.monotonic() - started, 1), 'updates': s['updates'],
                                  'walks': s['walks'], 'walkUpdates': s['walkUpdates'], 'crossings': s['crossings'], 'inFront': s['front'], 'eats': s['eats'],
                                  'bites': result['setup']['amount'] - s['amount'], 'releases': [f"{r['tick']}:{r['by']}" for r in s['releases']]}), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
