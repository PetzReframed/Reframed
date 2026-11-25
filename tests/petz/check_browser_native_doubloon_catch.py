"""A cat catches a South Seas doubloon a host brought, then the player goes to the Family Room, on the production page.

Reported case: in the South Seas, with the pirate host, the coin looked like a dark flat oval (a shadow)
and the cat seemed to pick it up away from it. In the original a holder's SetUsed (4a88f0: no "UsedA" in the doubloon
strips) leaves a pending holder that RunClicks (4a7070, +1d4 420740) takes for a drop, so the coin's RunClicksDropped
(100011e0) plays a dropped group while it is still held and leaves it lying flat in the hold, below a cat's paw
(petz/world/bugs/original/held-doubloon-drawn-lying-flat.md). The port keeps a held doubloon on
"GrabbedA" (petz/world/bugs/original/held-doubloon-drawn-lying-flat.md); this check pins that and that the
visit goes on without a stop.

Its own server on a free port with skipPregame; every browser is headless with --disable-gpu. The check adopts an
Orange Shorthair through Pick A Pet and goes to the South Seas through the Case's Go To. Cheat
Options > Rooms > Room items brings DoubloonA with a host (the room's own MakeHostCharacter with its gift draws
accepted). World hooks record every named filmstrip group a toy selects (the port's own selectNative... seams,
forwarding to the real playback). Required:
- a host that came by itself is sent back first (Hosts > Send back);
- the host takes the coin with "GrabbedA" (ToySprite RemInHostExtraCode 4ebe10) and, while it holds it, no dropped
  group is selected and the coin shows "GrabbedA" (frame 0) with a rectangle that has an area. A host may also walk
  off with its gift without offering it (goal 42's own choice), which deletes both; the gift is then asked for again,
  at most --gifts times;
- once the host lets it go, a dropped group plays and the coin lies flat on that group's last frame, as in the
  original;
- the host is sent back (one that stays plays with the coin too), and the cat is given goal 47 (investigate, plan
  42) toward the coin at priority 99 through the game's goal insertion (synthetic: the cat may also find it by
  itself) until it catches it (State 32 pounce: +394 at the +e8(20) ball, then SetUsed(cat), 4f7258..4f72ad), at
  most --attempts times;
- the catch selects "GrabbedA" and, while the cat holds the coin, no dropped group: the coin shows frame 0 with a
  rectangle that has an area and overlaps the cat's;
- Go To the Family Room arrives, and --after updates run there, with no page or runtime error.
Evidence (evidence.json, screenshots) goes to --out/<runtime>.

  set PYTHONPATH=.;local/hooks/pyhook
  .venv\\Scripts\\python.exe -m tests.petz.check_browser_native_doubloon_catch --runtime worker --out local/<new folder>
"""
import argparse, json, re, sys, threading, time
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_goto import SNAPSHOT, travel
from tests.petz.check_browser_rehoming import adopt
from tests.petz.built_pets import names as test_pet_names

GROUPS = r"""async(R,C,G)=>{const {createNativeFilmstripPlayback}=await import('/petz/native-filmstrip-playback.js');const {world,heap}=R.owners,log=G.coinGroups=[];
 for(const key of ['selectNativeToyPickupFilmstrip','selectNativeToyFilmstrip4351a0'])world[key]=(film,name)=>{if(log.length<2000)log.push({tick:world.getShlGlobals().field368,film:heap.token(film),name});return createNativeFilmstripPlayback(world).selectNamed(film,name);};return true;}"""
# The gift coin (the one a pet holds or the one with a non-empty rectangle; an entry doubloon the room laid out keeps
# an empty one), the host, the cat.
PROBE = r"""async R=>{const {isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js');const {world,manager,heap}=R.owners,area=world.global66a820,host=area.fieldc6c?.fieldc??null;
 const tok=x=>{try{return x?heap.token(x):null;}catch{return null;}},out={tick:world.getShlGlobals().field368,area:(b=>String.fromCharCode(...b.slice(0,b.indexOf(0))))(area.field32a),coins:[],cat:null,host:null};
 for(const a of manager.actors.slice(0,manager.actorCount)){if(!a)continue;try{const s=a.execution;
  if(/^Toyz\/Doubloon[ABC]\.toy$/.test(s.field0?.module?.container??'')){const f=s.field3c24;out.coins.push({token:tok(a),film:tok(f),rect:[s.field140,s.field144,s.field148,s.field14c],inArea:s.field3b64===area,frame:f?.field112,deleting:s.flag1c8&255});}
  else if(isNativeBreedVtable(s.field0)){const g=s.field3d50?.field14?.[0],row={token:tok(a),state:s.field3d04,goal:g?[g.field4,g.field44,g.field38]:null,held:tok(s.field330c),rect:[s.field140,s.field144,s.field148,s.field14c]};if(a===host)out.host=row;else if(s.field3b64===area)out.cat=row;}
 }catch{}}return out;}"""
GOAL = r"""async(R,C,G,coinToken)=>{const {nativeRuntimeMemoryFor}=await import('/shared/native-runtime-memory.js'),{createNativeHeapRecordViews}=await import('/petz/native-actor-storage.js'),{createNativeReferenceLink,constructNativeSpriteReference}=await import('/petz/native-reference-link.js'),{isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js');
 const {createNativeGoalTokens}=await import('/petz/native-petting-cleanup.js'),{createNativePetGoalNotification}=await import('/petz/native-pet-goal-notification.js'),{createNativeGoalInsertion}=await import('/petz/native-goal-insertion.js'),{runNativeSynchronousTask}=await import('/petz/native-runtime-continuation.js');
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
    tests/petz/check_browser_cheat_room_items.py does; one arriving, leaving or holding something is waited for."""
    first = tick(); sent = 0
    while native(page, PROBE)['host']:
        assert tick() - first < 3000, 'a host stayed in the room'
        try: native(page, "async R=>R.cheatOptions.apply({action:'send-host',roomId:'southSeas'})"); sent += 1
        except Exception as error:
            if not re.search(r'\b(arriving|leaving|changing|none|noHosts|held)\b', str(error)): raise  # gone meanwhile, or still holding
        page.wait_for_timeout(500)
    return sent


def run(browser, origin, runtime, out, attempts, after, gifts=10):
    e = {'runtime': runtime, 'attempts': []}
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page, errors, poll, _ = start(context, origin, runtime)

        def tick():  # the update count; a game that stopped fails the check with its own error
            state = page.evaluate(SNAPSHOT)
            if state['error']: raise RuntimeError(state['error'])
            return state['tick']
        e['actualRuntime'] = 'worker' if application_worker(page) else 'main'; assert e['actualRuntime'] == runtime, e
        e['adopted'] = adopt(page, poll, tick, 'Orange Shorthair', test_pet_names()['adopted'], 'Tester')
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
            known.add(gift['token']); held_rows = []
            # Held by the host: "GrabbedA" and no dropped group until the host lets it go.
            while tick() - first < 1200:
                page.wait_for_timeout(80); row = native(page, PROBE); coin = next((c for c in row['coins'] if c['token'] == gift['token']), None)
                if coin and row['host'] and row['host']['held'] == gift['token']: held_rows.append({'tick': row['tick'], 'frame': coin['frame'], 'rect': coin['rect']})
                if coin is None or coin['inArea'] and coin['frame'] in LAST.values(): break
            seen = groups(page, gift['film'], 0); names = [g['name'] for g in seen]
            e['gifts'].append({'offered': row, 'groups': names, 'held': held_rows[-6:]})
            # The host takes the coin with "GrabbedA". Its move into the room asks for "RestingA", which the doubloon
            # strips lack: the port queues DroppedA's last frame for it straight on the filmstrip, past these hooks
            # (petz/world/bugs/original/entry-doubloons-and-gifted-jewels-are-invisible.md), so at most a strip's own
            # "RestingA" comes first.
            assert 'GrabbedA' in names and set(names[:names.index('GrabbedA')]) <= {'RestingA'}, names
            grabbed = seen[names.index('GrabbedA')]
            settled = [h for h in held_rows if h['tick'] > grabbed['tick'] + 2]
            assert all(h['frame'] == 0 and h['rect'][2] > h['rect'][0] and h['rect'][3] > h['rect'][1] for h in settled), ("not GrabbedA in the host's hold", held_rows)
            if held_rows: assert not [g for g in seen if g['name'] in LAST and g['tick'] <= held_rows[-1]['tick']], ('a dropped group while the host held it', seen, held_rows[-1])
            if coin and coin['inArea']: break
            # The host left with it: wait until the room has no host, then ask again.
            while native(page, PROBE)['host'] and tick() - first < 2400: page.wait_for_timeout(200)
        e['offered'] = row; e['hostGroups'] = names
        assert coin and coin['inArea'], ('no host let its coin go', e['gifts'])
        assert settled, ('the host was never seen holding the coin', e['gifts'][-1])
        assert any(n in LAST for n in names), ('let go, the coin played no dropped group', names)
        page.screenshot(path=str(out / 'offered.png')); e['sentBackAfter'] = no_host(page, tick)  # a host that stays plays with the coin too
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
        # While the cat holds it: "GrabbedA" in its hold, no dropped group.
        held_rows = []; first = tick()
        while tick() - first < 60:
            page.wait_for_timeout(80); row = native(page, PROBE); held = next((c for c in row['coins'] if c['token'] == gift['token']), None)
            if held is None or not row['cat'] or row['cat']['held'] != gift['token']: break
            held_rows.append({'tick': row['tick'], 'frame': held['frame'], 'rect': held['rect'], 'cat': row['cat']['rect']})
            if len(held_rows) == 6: page.screenshot(path=str(out / 'held.png'))
        e['held'] = held_rows
        seen = groups(page, gift['film'], e['offered']['tick'])
        grabs = [g for g in seen if g['name'] == 'GrabbedA' and g['tick'] <= at]; assert grabs, seen
        e['catchGroups'] = [g['name'] for g in seen if g['tick'] >= grabs[-1]['tick']]
        settled = [h for h in held_rows if h['tick'] > grabs[-1]['tick'] + 2]
        assert settled, ('the cat let the coin go at once', held_rows)
        overlap = lambda a, b: a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]
        for h in settled:
            assert h['frame'] == 0 and h['rect'][2] > h['rect'][0] and h['rect'][3] > h['rect'][1], ("not GrabbedA in the cat's hold", h)
            assert overlap(h['rect'], h['cat']), ('the coin is not at the cat', h)
        assert not [g for g in seen if g['name'] in LAST and grabs[-1]['tick'] <= g['tick'] <= settled[-1]['tick']], ('a dropped group while the cat held it', seen)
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
    parser.add_argument('--attempts', type=int, default=20, help='most times the cat is given the investigate goal')
    parser.add_argument('--after', type=int, default=300, help='updates run in the Family Room')
    parser.add_argument('--gifts', type=int, default=10, help='most gifts asked for until a host lets one go')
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
                                  'hostGroups': result['hostGroups'][:4], 'catchGroups': result['catchGroups'][:4], 'heldByCat': result['held'][-1], 'end': result['end']['area']}), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
