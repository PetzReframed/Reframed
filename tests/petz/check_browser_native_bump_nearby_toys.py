"""Drop a cat built for the run in the Snow Scene so StateDropped bumps the toys beside it (Pet +954).

Reproduces a game stop (worker runtime, Snow Scene): StateDropped's Pet +954 (BumpNearbyToys
5808c0) had no route and stopped the game. StateDropped calls it on the landing's cue 6 when
+414(self, 5) is 0 and no pillow is under the pet; a pet with trait 5 at 0 dropped low and slowly,
away from the screen bottom, takes the feet landing (cat 530 -> 622, cue 6).
On the production page with real input: import a male cat built for the run,
admit it from the Case, Go To the Snow Scene, carry the cat by the scruff with the right button
and release it without moving the mouse. Synthetic: the cat's trait 5 is set to 0 (the reported
pet had it at 0). Each landing records the cue-6 update and any resting scene toy that started
moving there. Default worker runtime; --runtime main pins the main-thread runtime.
"""
import argparse
import hashlib
import json
import threading
import time
from pathlib import Path

from playwright.sync_api import sync_playwright
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from tests.petz.native_application_context import native, application_worker
from tests.petz.native_case_admission_browser import admit_native_case_pet
from tests.petz.check_browser_native_goto import built_cat, PET, AREA, SNAPSHOT, travel
# The file of the cat built for the run; main() builds it under --out.
CAT_FILE = None
from tests.petz.check_browser_native_carrying import ACTOR, PAGE, STATE, SCRUFF

TRAIT5 = "async R=>{const {createNativeTraitMapping}=await import('/petz/native-trait-mapping.js');" + ACTOR + """
 const heap=R.owners.heap,rows=heap.readPointer(a.execution.field4b64.field5bb84,4),b=heap.bytes(rows,5*32,32),d=new DataView(b.buffer,b.byteOffset,32);
 const before=createNativeTraitMapping(a,world).value(5,a);d.setInt32(4,0,true);d.setInt32(0x14,0,true);return[before,createNativeTraitMapping(a,world).value(5,a)];}"""
# The pet's +318 point, the Shell screen bottom and +3e08 (the feet landing needs bottom - y >= 4 x +3e08).
GEOMETRY = "async R=>{const {createNativePetRelativePoint}=await import('/petz/native-pet-relative-point.js');" + ACTOR + PAGE + """
 const p=createNativePetRelativePoint(world).relativePoint(a,{},a),shell=world.getShlGlobals();
 return{point:[p.field0,p.field4],page:page(p.field0,p.field4),bottom:shell.field2b8,e08:a.execution.field3e08,scale:box.height/client.clientHeight};}"""
OBSERVE = """(R,C,G)=>{""" + ACTOR + """
 const heap=R.owners.heap,f64=(x,o)=>{const b=heap.bytes(x,o,8);return new DataView(b.buffer,b.byteOffset,8).getFloat64(0,true);};
 const toys=()=>manager.actors.slice(0,manager.actorCount).filter(x=>x&&x!==a&&x.execution.field3b64===world.global66a820&&x.execution.field0?.module?.container?.startsWith('Toyz/')).map(x=>({toy:x.execution.field0.module.container,speed:f64(x,0x3bd0),rect:[x.execution.field140,x.execution.field144,x.execution.field148,x.execution.field14c]}));
 if(G.bumpHooked)return true;G.bumpHooked=true;const original=world.dispatchWorldSpriteUpdateTask;G.bumpObservation=[];
 world.dispatchWorldSpriteUpdateTask=function*(actor,receiver,phase,...args){const mine=phase===8&&isCat(actor),before=mine?toys():null;const result=yield*original.call(this,actor,receiver,phase,...args);
  if(mine){const s=actor.execution,row={state:actor.stateMachine.field4,action:s.field4b30,cue6:(s.field3068&64)!==0};
   if(row.state===10&&row.cue6){const after=toys();row.bumped=after.filter((t,i)=>before[i]&&before[i].toy===t.toy&&before[i].speed===0&&t.speed>0).map(t=>t.toy);row.toys=after.length;}
   const last=G.bumpObservation.at(-1);if(!last||JSON.stringify(last)!==JSON.stringify(row))G.bumpObservation.push(row);}
  return result;};return true;}"""


def run(browser, origin, runtime):
    original_hash = hashlib.sha256(Path(CAT_FILE).read_bytes()).hexdigest()
    context = browser.new_context(viewport={'width': 1200, 'height': 900})
    try:
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(getattr(error, 'stack', None) or str(error)))
        page.on('worker', lambda worker: worker.on('console', lambda message: errors.append(message.text) if message.type == 'error' else None))
        page.goto(origin + ('/petz/?runtime=main' if runtime == 'main' else '/petz/'))
        page.evaluate("async()=>{window.entryModule=await import('/petz/app.js');}")

        def poll(expression, arg=None, timeout=240):
            until = time.monotonic() + timeout
            while time.monotonic() < until:
                state = page.evaluate(SNAPSHOT)
                if state['error'] or errors:
                    page.wait_for_timeout(1000)
                    raise RuntimeError('\n'.join(([state['error']] if state['error'] else []) + errors))
                notice = page.locator('dialog[role=alertdialog][open]')
                if notice.count():
                    notice.first.get_by_role('button').first.click()
                    continue
                if page.evaluate(expression, arg):
                    return
                page.wait_for_timeout(50)
            raise AssertionError('Timed out waiting for ' + expression)

        tick = lambda: page.evaluate(SNAPSHOT)['tick']
        ticks = lambda count: poll('t=>entryModule.applicationSession.snapshot().application.tick>=t', tick() + count)
        page.locator('input[type=file]').set_input_files(CAT_FILE)
        page.get_by_role('status').filter(has_text='Pet imported.').wait_for(timeout=30000)
        page.get_by_role('button', name='Run', exact=True).click()
        intro, until = [], time.monotonic() + 240
        while time.monotonic() < until:
            state = page.evaluate(SNAPSHOT)
            if state['error'] or errors:
                raise RuntimeError(state['error'] or '\n'.join(errors))
            if state['phase'] == 'playing' and state['tick'] >= 20:
                break
            dialog = page.locator('[role=dialog]')
            if dialog.count():
                identity = dialog.last.get_attribute('data-native-dialog-id')
                if identity is not None and identity not in intro:
                    intro.append(identity)
                    for control in ('10001', '10002'):
                        button = dialog.last.locator(f'[data-native-control-id="{control}"]')
                        if button.count() and button.is_enabled():
                            button.click()
                            break
            page.wait_for_timeout(100)
        poll("()=>{const s=entryModule.applicationSession.snapshot();return s.phase==='playing'&&s.application.tick>=20;}")
        if native(page, AREA) != 'Family Room':
            travel(page, poll, tick, 'global66aacc', 0x3c90, 'Family Room')

        def settled(limit=300):
            admissions, until = 0, time.monotonic() + limit
            while True:
                poll('()=>true')
                pets = native(page, PET)
                if len(pets) == 1 and pets[0]['inCurrentArea'] and pets[0]['state'] not in (13, 15, 16):
                    return
                if time.monotonic() > until:
                    raise AssertionError({'admission': pets})
                if not pets and admissions < 3:
                    admit_native_case_pet(page, poll)
                    admissions += 1
                page.wait_for_timeout(200)
        settled()
        travel(page, poll, tick, 'global66ab54', 0x3ca4, 'Snow Scene')
        settled()
        out = {'runtime': 'worker' if application_worker(page) else 'main', 'area': native(page, AREA), 'trait5': native(page, TRAIT5)}
        assert out['runtime'] == runtime and out['area'] == 'Snow Scene' and out['trait5'][1] == 0, out
        native(page, OBSERVE)
        print(json.dumps({'stage': 'ready', **out}), flush=True)

        def grab():
            for attempt in range(80):
                point = native(page, SCRUFF)
                if point and not point.get('missing'):
                    page.mouse.move(point['x'], point['y'])
                    page.mouse.down(button='right')
                    ticks(2)
                    state = native(page, STATE)
                    if state and state['state'] == 9 and state['held']:
                        return point
                    page.mouse.up(button='right')
                ticks(3)
            raise AssertionError({'grab': native(page, STATE)})

        out['landings'] = []
        for attempt in range(6):
            point = grab()
            # Raise the held cat until its +318 point is more than 4 x +3e08 above the screen bottom
            # (a little higher on each attempt), then hold the mouse still and let go.
            geometry = native(page, GEOMETRY)
            want = geometry['bottom'] - 4 * geometry['e08'] - 20 - 30 * attempt
            for _ in range(80):
                geometry = native(page, GEOMETRY)
                if geometry['point'][1] <= want:
                    break
                point = {'x': point['x'], 'y': point['y'] - min(12, geometry['point'][1] - want) * geometry['scale']}
                page.mouse.move(point['x'], point['y'])
                ticks(1)
            ticks(4)
            native(page, '(R,C,G)=>{G.bumpObservation=[];}')
            page.mouse.up(button='right')
            for _ in range(300):
                ticks(1)
                state = native(page, STATE)
                if state['state'] not in (9, 10):
                    break
            landing = {'geometry': geometry, 'observation': native(page, '(R,C,G)=>G.bumpObservation')}
            out['landings'].append(landing)
            print(json.dumps({'stage': 'landing', 'attempt': attempt, **landing}), flush=True)
            assert state['state'] not in (9, 10, 13) and not state['holder'], state
            if any(row['state'] == 10 and row['cue6'] for row in landing['observation']):
                break
            ticks(40)
        cue = [row for landing in out['landings'] for row in landing['observation'] if row['state'] == 10 and row['cue6']]
        assert cue, out
        out['cue6'] = cue
        assert not errors, errors
        assert hashlib.sha256(Path(CAT_FILE).read_bytes()).hexdigest() == original_hash
        out['originalUnchanged'] = True
        return out
    finally:
        context.close()


def main():
    global CAT_FILE
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--out', type=Path, default=Path(__file__).resolve().parents[2] / 'local' / 'bump-nearby-toys', help='folder for the cat built for the run')
    args = parser.parse_args()
    CAT_FILE = built_cat(args.out)
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': False})

    class Handler(base):
        def log_message(self, *args):
            pass

    server = PetzHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel='msedge', headless=True)
            try:
                print(json.dumps(run(browser, f'http://127.0.0.1:{server.server_port}', args.runtime)), flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
