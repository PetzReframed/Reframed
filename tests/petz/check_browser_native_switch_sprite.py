"""A dog switches the toy it ran off with for a Stick or a Bone, in the Family Room, on the production page.

Reproduces a game stop: on the worker runtime the game stopped in the Family Room with "Native ssBringProp plan
requires invokeUnknownNativeSSBringPropOwnerVirtual". GoalSwitchSprite (goal 100, filter 54e640, dogs only) has the dog
pick up a toy (plan 64), run off the screen with it and come back with a Stick or a Bone (PlanSwitchSprite, plan 97,
56c210). In phase 48, off the screen, the dog lets the toy go (DetachSprites), takes the new toy (GetNewToy 56c6a0) and
deletes the old one through that toy's own +6c(1) (56c51d..56c538). The plan's router had no +6c for a toy.

Its own server on a free port with skipPregame; every browser is headless with --disable-gpu. The check adopts a
Labrador through Pick A Pet (it goes to the Family Room), makes a Tennis Ball through the game's own toy spawn (the
path GetNewToy uses: \\Resource\\Toyz, InitToy +2d8(1, 0), into the current Area) beside the dog, and gives the dog
goal 100 toward the ball at priority 99 through the game's goal insertion (GoalToken 51a460, GoalManager +10), as
Cheat Options' Send back adds a goal. Synthetic: the goal is given instead of waiting for its filter (trait 10 at
least 95 and a toy within 40 pixels). Everything after is the game's own: the pickup, the run point
(descriptor +c 56c7a0, which refuses unless the dog faces an edge; the goal is then given again, at most --attempts
times), the run off the screen, the switch and the way back, at Game Speed 3x.

Required: the plan reaches phase 48 or later; the Tennis Ball is deleted (+1c8 set, or freed); a new Stick or Bone is
the toy in the dog's mouth (+330c) while the plan runs on; no page or runtime error; then --after more updates run
without an error. Evidence (evidence.json, screenshots) goes to --out/<runtime>.

  set PYTHONPATH=.;local/hooks/pyhook
  .venv\\Scripts\\python.exe -m tests.petz.check_browser_native_switch_sprite --runtime worker --out local/<new folder>
"""
import argparse, json, sys, threading, time
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.check_browser_native_options import start
from tests.petz.native_application_context import native, application_worker
from tests.petz.check_browser_native_goto import SNAPSHOT, AREA
from tests.petz.check_browser_rehoming import adopt
from tests.petz.built_pets import names

# The adopted dog (species +3ac8 = 1) in the current Area, and a Tennis Ball made beside it.
SETUP = r"""async(R,C,G)=>{const {createNativeToySpawn}=await import('/petz/native-toy-spawn.js'),{createNativeSceneMembership}=await import('/petz/native-scene-membership.js'),{createNativeAlpoDrawPoint}=await import('/petz/native-alpo-draw-point.js'),{isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js');
 const {world,manager,heap}=R.owners,area=world.global66a820;
 const dog=manager.actors.slice(0,manager.actorCount).find(a=>{try{const s=a.execution;return isNativeBreedVtable(s.field0)&&s.field3b64===area&&s.field3ac8===1;}catch{return false;}});
 if(!dog)return{dog:null};
 const spawner=createNativeToySpawn(world),toy=spawner.spawn('\\Resource\\Toyz\\Tennis Ball.toy');spawner.toyVirtual(toy,toy.execution.field0,0x2d8,1,0);
 createNativeSceneMembership(world).addToCurrent(world.global66a810,toy,-1);
 const s=dog.execution,x=((s.field140+s.field148)>>1)+50,y=s.field14c-5;createNativeAlpoDrawPoint(toy,world).setDrawPoint({},x,y);
 G.switchCheck={dog,toy,given:0};return{dog:heap.token(dog),toy:heap.token(toy),at:[x,y]};}"""
# Goal 100 (GoalSwitchSprite) toward the ball at priority 99, as browser-cheat-hosts.js addGoalTask adds a goal.
GOAL = r"""async(R,C,G)=>{const {nativeRuntimeMemoryFor}=await import('/shared/native-runtime-memory.js'),{createNativeHeapRecordViews}=await import('/petz/native-actor-storage.js'),{createNativeReferenceLink,constructNativeSpriteReference}=await import('/petz/native-reference-link.js');
 const {createNativeGoalTokens}=await import('/petz/native-petting-cleanup.js'),{createNativePetGoalNotification}=await import('/petz/native-pet-goal-notification.js'),{createNativeGoalInsertion}=await import('/petz/native-goal-insertion.js'),{runNativeSynchronousTask}=await import('/petz/native-runtime-continuation.js');
 const {world}=R.owners,{dog,toy}=G.switchCheck,empty='global66acf8' in world?world.global66acf8:world.getNativeNullSprite();
 function* add(){const heap=nativeRuntimeMemoryFor(dog),raw=heap.registerStackStorage(new Uint8Array(0x180)),views=createNativeHeapRecordViews(heap,raw),links=createNativeReferenceLink(world),notes=createNativePetGoalNotification(world);
  for(let n=0x140;n<0x160;n+=4)views.pointers.add(n);const goal=notes.projectGoal(views,0),second=constructNativeSpriteReference(views.record(0x150,16)),first=constructNativeSpriteReference(views.record(0x140,16));
  links.assign(second,empty);links.assign(first,toy);createNativeGoalTokens(dog,world).constructParameterizedGoal(goal,100,99,first,second,-1,-1,-1);
  yield* createNativeGoalInsertion(dog,world).addGoalTask(dog.execution.field3d50,goal);notes.destroyGoal(goal);heap.releaseStackStorage(raw);}
 runNativeSynchronousTask(add());G.switchCheck.given++;const g=dog.execution.field3d50.field14[0];return{given:G.switchCheck.given,top:g?[g.field4,g.field44]:null};}"""
# The dog's top goal and plan phase, what it holds, the ball and every Stick or Bone in the game.
PROBE = r"""async(R,C,G)=>{const {world,manager,heap}=R.owners,{dog,toy}=G.switchCheck,s=dog.execution,live=a=>{try{heap.bytes(a);return true;}catch{return false;}};
 const g=s.field3d50.field14?.[0],plan=g?.field40,held=s.field330c,name=a=>a?.execution?.field0?.module?.container??null;
 const fresh=manager.actors.slice(0,manager.actorCount).filter(a=>{try{return a!==toy&&/^Toyz\/(Stick|Bone)\.toy$/.test(name(a));}catch{return false;}}).map(a=>({token:heap.token(a),module:name(a),deleting:a.execution.flag1c8&255,heldByDog:a===held}));
 return{tick:world.getShlGlobals().field368,area:(b=>String.fromCharCode(...b.slice(0,b.indexOf(0))))(world.global66a820.field32a),state:s.field3d04,goal:g?[g.field4,g.field44,g.field38]:null,phase:plan&&g?.field4===100?[plan.field4,plan.field38,plan.field34]:null,
  held:held?{token:heap.token(held),module:name(held),isBall:held===toy}:null,ball:live(toy)?{deleting:toy.execution.flag1c8&255,inArea:toy.execution.field3b64===world.global66a820}:'freed',fresh,rect:[s.field140,s.field144,s.field148,s.field14c]};}"""


def run(browser, origin, runtime, out, attempts, after):
    e = {'runtime': runtime, 'attempts': [], 'phases': []}
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page, errors, poll, _ = start(context, origin, runtime)

        def tick():  # the update count; a game that stopped fails the check with its own error
            state = page.evaluate(SNAPSHOT)
            if state['error']: raise RuntimeError(state['error'])
            return state['tick']
        e['actualRuntime'] = 'worker' if application_worker(page) else 'main'; assert e['actualRuntime'] == runtime, e
        e['adopted'] = adopt(page, poll, tick, 'Labrador', names()['adopted'], 'Tester'); assert native(page, AREA) == 'Family Room'
        e['setup'] = native(page, SETUP); assert e['setup']['dog'], e
        native(page, 'R=>R.gameSpeed.choose(3)'); page.mouse.move(1150, 60)
        switched = None; shots = 0
        for attempt in range(attempts):
            e['attempts'].append(native(page, GOAL)); first = tick(); seen = set()
            while tick() - first < 900:
                page.wait_for_timeout(100); row = native(page, PROBE)
                if errors: break
                if row['phase'] and (row['phase'][1], row['phase'][2]) not in seen:
                    seen.add((row['phase'][1], row['phase'][2])); e['phases'].append({'attempt': attempt, **row})
                if row['phase'] and row['phase'][0] == 97 and row['phase'][1] >= 48 and shots < 6:
                    shots += 1; page.screenshot(path=str(out / f'switch-{shots}-{row["tick"]}.png'))
                if row['ball'] == 'freed' or row['ball']['deleting']:
                    switched = row; break
                if not row['goal'] or row['goal'][0] != 100:
                    break  # the goal ended (a run point refused, the dog let the ball go); give it again
            if switched or errors: break
        e['switched'] = switched; assert not errors, errors
        assert switched, ('the dog never switched the ball', e['phases'][-6:])
        assert any(p['phase'] and p['phase'][0] == 97 and p['phase'][1] >= 48 for p in e['phases']), e['phases'][-6:]
        # The new toy is in the dog's mouth while the plan runs on (it comes back with it).
        first = tick(); carrying = None
        while tick() - first < 60:
            row = native(page, PROBE)
            if row['held'] and row['held']['module'] in ('Toyz/Stick.toy', 'Toyz/Bone.toy') and not row['held']['isBall']: carrying = row; break
            page.wait_for_timeout(100)
        e['carrying'] = carrying; assert carrying, ('no Stick or Bone in the mouth after the switch', native(page, PROBE))
        page.screenshot(path=str(out / 'after-switch.png'))
        first = tick()
        while tick() - first < after:
            page.wait_for_timeout(200)
            if errors: break
        e['end'] = native(page, PROBE); e['errors'] = errors; assert not errors, errors
        native(page, 'R=>R.gameSpeed.choose(1)'); page.screenshot(path=str(out / 'end.png'))
        return e
    finally:
        (out / 'evidence.json').write_text(json.dumps(e, indent=1), encoding='utf-8')
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--out', required=True, help='a new folder for evidence')
    parser.add_argument('--attempts', type=int, default=15, help='most times the goal is given')
    parser.add_argument('--after', type=int, default=300, help='updates run after the switch')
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
                started = time.monotonic(); result = run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime, out, args.attempts, args.after)
                print(json.dumps({'stage': 'switch-sprite-accepted', 'runtime': args.runtime, 'seconds': round(time.monotonic() - started, 1), 'attempts': len(result['attempts']),
                                  'switched': result['switched'], 'carrying': result['carrying']['held']}), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown(); server.server_close()


if __name__ == '__main__':
    main()
