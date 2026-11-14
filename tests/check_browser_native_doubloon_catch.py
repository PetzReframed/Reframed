"""A cat catches a South Seas doubloon a host brought, then the player goes to the Family Room, on the production page.

Owner report (2026-11-14): in the South Seas, with the pirate host, the coin looked like a dark flat oval (a shadow)
and the cat seemed to pick it up away from it. This is the original's own behaviour (quirks.md, "A pet holding a
doubloon shows it lying on the ground below it"); the check pins it and that the visit goes on without a stop.

Its own server on a free port with skipPregame; every browser is headless with --disable-gpu. The check adopts an
Orange Shorthair through Pick A Pet and goes to the South Seas through the Case's Go To. Cheat
Options > Rooms > Room items brings DoubloonA with a host (the room's own MakeHostCharacter with its gift draws
accepted). World hooks record every named filmstrip group a toy selects (the port's own selectNative... seams,
forwarding to the real playback). Required, as the original's bytes give it:
- a host that came by itself is sent back first (Hosts > Send back);
- the host holds the coin: GrabbedA when it takes it (ToySprite RemInHostExtraCode 4ebe10), then a dropped group on
  the next update (the gift's SetUsed(host) 4a88f0 finds no "UsedA" and leaves a pending holder; RunClicks 4a7070
  then sees it dropped: +1d4 420740, the coin's +19c 100011e0). A host may also walk off with its gift without
  offering it (goal 42's own choice), which deletes both; the gift is then asked for again, at most --gifts times;
- once the coin lies in the room, the cat is given goal 47 (investigate, plan 42) toward it at priority 99 through
  the game's goal insertion (synthetic: the cat may also find it by itself) until it catches it (State 32 pounce:
  +394 at the +e8(20) ball, then SetUsed(cat), 4f7258..4f72ad), at most --attempts times;
- the catch selects GrabbedA and the next update a dropped group again; the coin ends on that group's last frame,
  lying flat, its top below the middle of the cat (the canvas hold point (128, 90), GetHoldPoint 4a8180, places
  the low "lying" frame under the +e8(20) ball the catch holds it by);
- Go To the Family Room arrives, and --after updates run there, with no page or runtime error.
Evidence (evidence.json, screenshots) goes to --out/<runtime>.

  set PYTHONPATH=.;local/hooks/pyhook
  .venv\\Scripts\\python.exe -m tests.check_browser_native_doubloon_catch --runtime worker --out local/<new folder>
"""
import argparse, json, re, sys, threading, time
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from playwright.sync_api import sync_playwright
from petz.import_assets import load_project_assets
from petz.server import handler_for, PetzHTTPServer
from tests.check_browser_native_options import start
from tests.native_application_context import native, application_worker
from tests.check_browser_native_goto import SNAPSHOT, travel
from tests.check_browser_rehoming import adopt

GROUPS = r"""async(R,C,G)=>{const {createNativeFilmstripPlayback}=await import('/native-filmstrip-playback.js');const {world,heap}=R.owners,log=G.coinGroups=[];
 for(const key of ['selectNativeToyPickupFilmstrip','selectNativeToyFilmstrip4351a0'])world[key]=(film,name)=>{if(log.length<2000)log.push({tick:world.getShlGlobals().field368,film:heap.token(film),name});return createNativeFilmstripPlayback(world).selectNamed(film,name);};return true;}"""
# The gift coin (the one a pet holds or the one with a non-empty rectangle; an entry doubloon the room laid out keeps
# an empty one), the host, the cat.
PROBE = r"""async R=>{const {isNativeBreedVtable}=await import('/native-breed-startup-values.js');const {world,manager,heap}=R.owners,area=world.global66a820,host=area.fieldc6c?.fieldc??null;
 const tok=x=>{try{return x?heap.token(x):null;}catch{return null;}},out={tick:world.getShlGlobals().field368,area:(b=>String.fromCharCode(...b.slice(0,b.indexOf(0))))(area.field32a),coins:[],cat:null,host:null};
 for(const a of manager.actors.slice(0,manager.actorCount)){if(!a)continue;try{const s=a.execution;
  if(/^Toyz\/Doubloon[ABC]\.toy$/.test(s.field0?.module?.container??'')){const f=s.field3c24;out.coins.push({token:tok(a),film:tok(f),rect:[s.field140,s.field144,s.field148,s.field14c],inArea:s.field3b64===area,frame:f?.field112,deleting:s.flag1c8&255});}
  else if(isNativeBreedVtable(s.field0)){const g=s.field3d50?.field14?.[0],row={token:tok(a),state:s.field3d04,goal:g?[g.field4,g.field44,g.field38]:null,held:tok(s.field330c),rect:[s.field140,s.field144,s.field148,s.field14c]};if(a===host)out.host=row;else if(s.field3b64===area)out.cat=row;}
 }catch{}}return out;}"""
GOAL = r"""async(R,C,G,coinToken)=>{const {nativeRuntimeMemoryFor}=await import('/native-runtime-memory.js'),{createNativeHeapRecordViews}=await import('/native-actor-storage.js'),{createNativeReferenceLink,constructNativeSpriteReference}=await import('/native-reference-link.js'),{isNativeBreedVtable}=await import('/native-breed-startup-values.js');
 const {createNativeGoalTokens}=await import('/native-petting-cleanup.js'),{createNativePetGoalNotification}=await import('/native-pet-goal-notification.js'),{createNativeGoalInsertion}=await import('/native-goal-insertion.js'),{runNativeSynchronousTask}=await import('/native-runtime-continuation.js');
 const {world,manager,heap}=R.owners,area=world.global66a820,host=area.fieldc6c?.fieldc??null,actors=manager.actors.slice(0,manager.actorCount).filter(Boolean);
 const coin=actors.find(a=>{try{return heap.token(a)===coinToken;}catch{return false;}}),cat=actors.find(a=>{try{return a!==host&&isNativeBreedVtable(a.execution.field0)&&a.execution.field3b64===area;}catch{return false;}});
 if(!coin||!cat)return null;const empty='global66acf8' in world?world.global66acf8:world.getNativeNullSprite();
 function* add(){const h=nativeRuntimeMemoryFor(cat),raw=h.registerStackStorage(new Uint8Array(0x180)),views=createNativeHeapRecordViews(h,raw),links=createNativeReferenceLink(world),notes=createNativePetGoalNotification(world);
  for(let n=0x140;n<0x160;n+=4)views.pointers.add(n);const goal=notes.projectGoal(views,0),second=constructNativeSpriteReference(views.record(0x150,16)),first=constructNativeSpriteReference(views.record(0x140,16));
  links.assign(second,empty);links.assign(first,coin);createNativeGoalTokens(cat,world).constructParameterizedGoal(goal,47,99,first,second,-1,-1,-1);
  yield* createNativeGoalInsertion(cat,world).addGoalTask(cat.execution.field3d50,goal);notes.destroyGoal(goal);h.releaseStackStorage(raw);}
 runNativeSynchronousTask(add());const g=cat.execution.field3d50.field14[0];return g?[g.field4,g.field44]:null;}"""
LAST = {'DroppedA': 26, 'DroppedB': 45, 'DroppedC': 50}  # the last frame of each dropped group in the three strips


def groups(page, film, since):
    return [g for g in native(page, "async(R,C,G)=>G.coinGroups") if g['film'] == film and g['tick'] >= since]


def no_host(page, tick):
    """A host that came by itself is sent back first (Cheat Options > Hosts > Send back), as
    tests/check_browser_cheat_room_items.py does; one arriving or already leaving is waited for."""
    first = tick(); sent = 0
    while native(page, PROBE)['host']:
        assert tick() - first < 3000, 'a host stayed in the room'
        try: native(page, "async R=>R.cheatOptions.apply({action:'send-host',roomId:'southSeas'})"); sent += 1
        except Exception as error:
            if not re.search(r'\b(arriving|leaving|changing)\b', str(error)): raise
        page.wait_for_timeout(500)
    return sent


def run(browser, origin, runtime, out, attempts, after, gifts=4):
    e = {'runtime': runtime, 'attempts': []}
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page, errors, poll, _ = start(context, origin, runtime)

        def tick():  # the update count; a game that stopped fails the check with its own error
            state = page.evaluate(SNAPSHOT)
            if state['error']: raise RuntimeError(state['error'])
            return state['tick']
        e['actualRuntime'] = 'worker' if application_worker(page) else 'main'; assert e['actualRuntime'] == runtime, e
        e['adopted'] = adopt(page, poll, tick, 'Orange Shorthair', 'Catcher', 'Tester')
        travel(page, poll, tick, 'global66ab54', 0x3ca4, 'South Seas')
        native(page, GROUPS); before = native(page, PROBE); e['entryCoins'] = before['coins']
        page.mouse.move(1150, 60); known = {c['token'] for c in before['coins']}; e['gifts'] = []; coin = None
        for _ in range(gifts):
            native(page, 'R=>R.gameSpeed.choose(1)'); e.setdefault('sentBack', []).append(no_host(page, tick))
            native(page, "async R=>R.cheatOptions.apply({action:'bring-room-item',roomId:'southSeas',itemId:'DoubloonA'})")
            native(page, 'R=>R.gameSpeed.choose(3)'); first = tick(); gift = None
            while tick() - first < 600 and gift is None:
                page.wait_for_timeout(100); row = native(page, PROBE)
                gift = next((c for c in row['coins'] if c['token'] not in known), None)
            assert gift, ('no gift coin', row)
            known.add(gift['token'])
            # Held by the host: GrabbedA, then a dropped group on the next update.
            while tick() - first < 1200:
                page.wait_for_timeout(100); row = native(page, PROBE); coin = next((c for c in row['coins'] if c['token'] == gift['token']), None)
                if coin is None or coin['inArea'] and coin['frame'] in LAST.values(): break
            names = [g['name'] for g in groups(page, gift['film'], 0)]
            e['gifts'].append({'offered': row, 'groups': names})
            assert names[:2] == ['RestingA', 'GrabbedA'] and names[2:3] and names[2] in LAST, names
            if coin and coin['inArea']: break
            # The host left with it: wait until the room has no host, then ask again.
            while native(page, PROBE)['host'] and tick() - first < 2400: page.wait_for_timeout(200)
        e['offered'] = row; e['hostGroups'] = names
        assert coin and coin['inArea'], ('no host let its coin go', e['gifts'])
        page.screenshot(path=str(out / 'offered.png'))
        caught = None
        for attempt in range(attempts):
            e['attempts'].append(native(page, GOAL, gift['token'])); start_tick = tick()
            while tick() - start_tick < 700:
                page.wait_for_timeout(80); row = native(page, PROBE)
                if errors: break
                if row['cat'] and row['cat']['held'] == gift['token']: caught = row; break
                if not row['cat'] or not row['cat']['goal'] or row['cat']['goal'][0] != 47: break
            if caught or errors: break
        assert not errors, errors
        assert caught, ('the cat never caught the coin', row)
        e['caught'] = caught; at = caught['tick']; page.screenshot(path=str(out / 'caught.png'))
        coin = next(c for c in caught['coins'] if c['token'] == gift['token'])
        first = tick()
        while tick() - first < 80:
            page.wait_for_timeout(80); row = native(page, PROBE); held = next((c for c in row['coins'] if c['token'] == gift['token']), None)
            if held is None or row['cat']['held'] != gift['token'] or held['frame'] in LAST.values(): break
        e['held'] = row; page.screenshot(path=str(out / 'held.png'))
        # From the catch's GrabbedA (the last one before the catch was seen) up to the held row (the cat may let it go later).
        seen = [g for g in groups(page, gift['film'], e['offered']['tick']) if g['tick'] <= row['tick']]
        grabs = [i for i, g in enumerate(seen) if g['name'] == 'GrabbedA' and g['tick'] <= at]; assert grabs, seen
        names = [g['name'] for g in seen[grabs[-1]:]]
        e['catchGroups'] = names; assert any(n in LAST for n in names[1:]), names
        dropped = [n for n in names if n in LAST][-1]
        if held is not None and row['cat']['held'] == gift['token']:
            assert held['frame'] == LAST[dropped], (dropped, held)
            cat = row['cat']['rect']; assert held['rect'][1] > (cat[1] + cat[3]) // 2, ('the lying frame does not hang below the cat', cat, held)
        # Go To the Family Room and run there.
        native(page, 'R=>R.gameSpeed.choose(1)')
        travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Family Room'); native(page, 'R=>R.gameSpeed.choose(3)')
        first = tick()
        while tick() - first < after:
            page.wait_for_timeout(200)
            if errors: break
        e['end'] = native(page, PROBE); e['errors'] = errors; assert not errors, errors
        assert e['end']['area'] == 'Family Room', e['end']
        native(page, 'R=>R.gameSpeed.choose(1)'); page.screenshot(path=str(out / 'family-room.png'))
        return e
    finally:
        (out / 'evidence.json').write_text(json.dumps(e, indent=1), encoding='utf-8')
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--out', required=True, help='a new folder for evidence')
    parser.add_argument('--attempts', type=int, default=12, help='most times the cat is given the investigate goal')
    parser.add_argument('--after', type=int, default=300, help='updates run in the Family Room')
    parser.add_argument('--gifts', type=int, default=4, help='most gifts asked for until a host lets one go')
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
                started = time.monotonic(); result = run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, out, args.attempts, args.after, args.gifts)
                print(json.dumps({'stage': 'doubloon-catch-accepted', 'runtime': args.runtime, 'seconds': round(time.monotonic() - started, 1), 'attempts': len(result['attempts']),
                                  'hostGroups': result['hostGroups'][:4], 'catchGroups': result['catchGroups'][:4], 'end': result['end']['area']}), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
