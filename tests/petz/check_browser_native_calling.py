"""Call a cat built for the run with a real double-click on the production page.

Uses isolated browser storage, original Intro and Case admission. Passive reads
wait for a listening native goal and observe Event47 (Empty,cursor), Goal28,
interaction time and arrival within60 native pixels of the clicked floor point.
No state, input fields, RNG or goals are forced. Default worker; --runtime main
runs the same real input on the main thread. The original PET stays unchanged.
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

from tests.petz.check_browser_native_carrying import ACTOR, PAGE

STATE = """async R=>{const {createNativePetRelativePoint}=await import('/petz/native-pet-relative-point.js'),{createNativePetStateLocomotion}=await import('/petz/native-pet-state-locomotion.js');""" + ACTOR + PAGE + """
 if(!a)return null;const s=a.execution,p=createNativePetRelativePoint(world).relativePoint(a,{},a),d=createNativePetStateLocomotion(world).invoke(a,s.field0,0x908),c=world.global66ab54.execution;
 return{state:a.stateMachine.field4,inArea:s.field3b64===world.global66a820,listening:(d===null||d===0||d.flag17===0)&&!!s.field3d50.flag20,interaction:s.field4b64.field30,
  position:{x:p.field0,y:p.field4},rect:[s.field140,s.field144,s.field148,s.field14c],caseRect:[c.field140,c.field144,c.field148,c.field14c],width:client.clientWidth,height:client.clientHeight};}"""
POINT = "(R,C,G,[x,y])=>{" + ACTOR + PAGE + "return page(x,y);}"
FLOOR = """async(R,C,G,[x,y])=>{const {createNativePetRestoredAdmission}=await import('/petz/native-pet-restored-admission.js');const world=R.owners.world,area=world.global66a820;return createNativePetRestoredAdmission(world).floor(area,area.field0,{field0:x,field4:y});}"""
OBSERVE = """async(R,C,G)=>{const {nativePetEventRow}=await import('/petz/native-pet-event-insertion.js'),{createNativePetRelativePoint}=await import('/petz/native-pet-relative-point.js');""" + ACTOR + """
 G.Error.stackTraceLimit=Infinity;G.callObservation=null;
 const original=world.dispatchWorldSpriteUpdateTask;
 world.dispatchWorldSpriteUpdateTask=function*(actor,receiver,phase,...args){
  const observe=phase===8&&isCat(actor)&&G.callObservation;
  if(observe){const q=actor.execution.field4b48;for(let i=0;i<q.field4;i++){const row=nativePetEventRow(q.field0,i);if(row.field4===0x2f)observe.events.push({empty:row.field8.fieldc===world.global66acf8,cursor:row.field18.fieldc===world.global66a338});}}
  const result=yield* original.call(this,actor,receiver,phase,...args);
  if(observe&&manager.actors.slice(0,manager.actorCount).includes(actor)){
   const s=actor.execution,p=createNativePetRelativePoint(world).relativePoint(actor,{},actor),distance=Math.hypot(p.field0-observe.spot.x,p.field4-observe.spot.y);
   observe.updates++;for(const goal of s.field3d50.field14)if(goal.field4>0&&!observe.goals.includes(goal.field4))observe.goals.push(goal.field4);
   observe.closest=Math.min(observe.closest,distance);observe.interaction=s.field4b64.field30!==observe.beforeInteraction;
   if(observe.goals.includes(28)&&distance<60&&observe.arrivedAt===null)observe.arrivedAt=observe.updates;
   observe.position={x:p.field0,y:p.field4};
  }
  return result;
 };return true;}"""
BEGIN = """(R,C,G,spot)=>{""" + ACTOR + """const s=a.execution;G.callObservation={spot,beforeInteraction:s.field4b64.field30,events:[],goals:[],closest:1e9,interaction:false,updates:0,arrivedAt:null};return true;}"""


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
        intro = []
        until = time.monotonic() + 240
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
        admissions, until = 0, time.monotonic() + 300
        while True:
            poll('()=>true')
            pets = native(page, PET)
            if len(pets) == 1 and pets[0]['inCurrentArea'] and pets[0]['state'] not in (13, 15, 16):
                break
            if time.monotonic() > until:
                raise AssertionError({'admission': pets})
            if not pets and admissions < 3:
                admit_native_case_pet(page, poll)
                admissions += 1
            page.wait_for_timeout(200)
        native(page, OBSERVE)
        out = {'runtime': 'worker' if application_worker(page) else 'main', 'startTick': tick()}

        assert out['runtime'] == runtime, out
        print(json.dumps({'stage': 'ready', **out}), flush=True)
        out['attempts'] = []
        for attempt in range(6):
            # Wait for a native goal that accepts cursor interaction; never force a goal.
            deadline = time.monotonic() + 240
            while True:
                poll('()=>true')
                state = native(page, STATE)
                if state and state['inArea'] and state['listening'] and state['state'] not in (13, 15, 16):
                    break
                if state is None:
                    admit_native_case_pet(page, poll)
                if time.monotonic() > deadline:
                    raise AssertionError({'waitingForListeningGoal': state})
                ticks(3)
            position, bounds, case = state['position'], state['rect'], state['caseRect']
            y = min(state['height'] - 25, max(25, bounds[3] - 10))
            candidates = []
            for delta in (250, -250, 320, -320):
                x = position['x'] + delta
                if not 40 < x < state['width'] - 40:
                    continue
                # A cat may correctly refuse a cursor above the scene's floor.
                floor = native(page, FLOOR, [x, y])
                py = max(y, floor + 10)
                if py >= state['height'] - 10 or (case[0] - 15 <= x <= case[2] + 15 and case[1] - 15 <= py <= case[3] + 15):
                    continue
                candidates.append({'x': x, 'y': py})
            if not candidates:
                ticks(10)
                continue
            spot = candidates[attempt % len(candidates)]
            start_distance = ((position['x'] - spot['x']) ** 2 + (position['y'] - spot['y']) ** 2) ** 0.5
            point = native(page, POINT, [spot['x'], spot['y']])
            native(page, BEGIN, spot)
            page.mouse.move(point['x'], point['y'])
            ticks(2)
            page.mouse.dblclick(point['x'], point['y'], delay=100)
            print(json.dumps({'stage': 'called', 'attempt': attempt + 1, 'spot': spot, 'startDistance': start_distance}), flush=True)
            for _ in range(120):
                ticks(3)
                result = native(page, '(R,C,G)=>G.callObservation')
                if result['arrivedAt'] is not None or result['updates'] >= 400:
                    break
                if result['updates'] >= 20 and 28 not in result['goals']:
                    break
            result['startDistance'] = start_distance
            out['attempts'].append(result)
            print(json.dumps({'stage': 'observed', 'result': result}), flush=True)
            if result['arrivedAt'] is not None and result['interaction'] and any(event['empty'] and event['cursor'] for event in result['events']):
                out['result'] = result
                break
        assert 'result' in out, out
        assert 28 in out['result']['goals'], out
        assert out['result']['closest'] < 60 and out['result']['startDistance'] > 200, out
        assert not errors, errors
        assert hashlib.sha256(Path(CAT_FILE).read_bytes()).hexdigest() == original_hash
        out['originalUnchanged'] = True
        out['endTick'] = tick()
        return out
    finally:
        context.close()


def main():
    global CAT_FILE
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--out', type=Path, default=Path(__file__).resolve().parents[2] / 'local' / 'calling', help='folder for the cat built for the run')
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
